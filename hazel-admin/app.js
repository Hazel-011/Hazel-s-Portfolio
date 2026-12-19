// Hazel ADMIN: sign in, upload designs, manage projects and site text.
// Saves to the same storage the public hazel-portfolio site reads from.
const express = require('express');
const sharp = require('sharp');
const crypto = require('crypto');
const path = require('path');
const storage = require('./lib/storage');
const SEED_PROJECTS = require('./lib/seed-projects.json');

const IS_VERCEL = !!process.env.VERCEL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || (IS_VERCEL ? '' : 'changeme');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('hz-session:' + ADMIN_PASSWORD).digest('hex');
const PUBLIC_DIR = path.join(__dirname, 'public');
// Optional: address of the public portfolio, so the dashboard can link to it (e.g. https://hazel.vercel.app)
const PORTFOLIO_URL = /^https?:\/\//i.test(process.env.PORTFOLIO_URL || '') ? process.env.PORTFOLIO_URL.replace(/\/+$/, '') : '';

const DEFAULT_SITE = {
  name: 'Hazel',
  tagline: 'Visual identity & brand design',
  intro: 'I help brands find a clear, memorable look and the system to keep it consistent everywhere it shows up.',
  about:
    "I'm Hazel, a visual identity and brand designer. I work with founders and small teams to turn what a business stands for into a logo, a colour and type system, and the everyday pieces that bring it to life.\n\nMy approach is simple: listen closely, strip away what isn't needed, and design something that feels inevitable.",
  services: ['Brand strategy', 'Logo & identity', 'Visual systems', 'Packaging', 'Brand guidelines', 'Print & digital collateral'],
  email: 'hello@example.com',
  instagram: '',
  behance: '',
  linkedin: '',
  heroTitle: 'Brands that feel inevitable.',
  heroAccent: 'inevitable.',
  workTitle: 'Work',
  workIntro: 'Identities, systems and the details in between.',
  contactTitle: "Let's make\nsomething.",
  contactIntro: "Tell me about your brand and where it's headed. I reply within a couple of working days.",
  photo: null
};

const ACCENTS = ['ember', 'azure', 'lime', 'violet', 'rose', 'sun'];
const clip = (v, n) => String(v ?? '').slice(0, n);
const slugify = (s) =>
  String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
const uniqueSlug = (base, projects, selfId) => {
  let slug = base, i = 2;
  while (projects.some((p) => p.slug === slug && p.id !== selfId)) slug = `${base}-${i++}`;
  return slug;
};

// ---------- data access (short in-memory cache for the public site on Vercel Blob) ----------
const TTL = 20 * 1000;
const cache = new Map();
const getDoc = async (name, fresh) => {
  const hit = cache.get(name);
  if (!fresh && hit && storage.mode === 'blob' && Date.now() - hit.t < TTL) return hit.v;
  const v = await storage.readJSON(name);
  if (v !== null) cache.set(name, { v, t: Date.now() });
  return v;
};
const setDoc = async (name, data) => { await storage.writeJSON(name, data); cache.set(name, { v: data, t: Date.now() }); };

async function getProjects(fresh = false) {
  let list = await getDoc('projects', fresh);
  if (list === null) {
    list = JSON.parse(JSON.stringify(SEED_PROJECTS));       // first run: start with sample projects
    if (storage.mode !== 'unconfigured') await setDoc('projects', list);
  }
  return list.sort((a, b) => a.order - b.order);
}
async function getSite(fresh = false) {
  const s = await getDoc('site', fresh);
  return { ...DEFAULT_SITE, ...(s || {}) };
}

// ---------- auth: stateless signed cookie (works across serverless instances) ----------
const SESSION_MS = 1000 * 60 * 60 * 12;
const sign = (s) => crypto.createHmac('sha256', SESSION_SECRET).update(s).digest('base64url');
const makeToken = () => { const exp = String(Date.now() + SESSION_MS); return `${exp}.${sign(exp)}`; };
const validToken = (t) => {
  if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const parseCookies = (req) =>
  Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=').map(decodeURIComponent)).filter((p) => p[0]));
const isAdmin = (req) => !!ADMIN_PASSWORD && validToken(parseCookies(req).hz_session);
const requireAdmin = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'Not signed in' }));
const safeEqual = (a, b) => {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};
const attempts = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- images ----------
async function processImage(buffer) {
  const id = crypto.randomBytes(8).toString('hex');
  const img = sharp(buffer, { failOn: 'none', limitInputPixels: 120e6 }).rotate();
  const full = await img.clone().resize({ width: 2400, withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  const thumb = await img.clone().resize({ width: 900, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  const [src, thumbUrl] = await Promise.all([
    storage.saveFile(full.data, `${id}.webp`, 'image/webp'),
    storage.saveFile(thumb, `${id}-thumb.webp`, 'image/webp')
  ]);
  const ratio = full.info.width && full.info.height ? +(full.info.width / full.info.height).toFixed(4) : 1.5;
  return { src, thumb: thumbUrl, ratio };
}

function cleanImage(i) {
  if (!i || !storage.isAllowedUrl(i.src)) return null;
  const ratio = Number(i.ratio);
  return {
    src: i.src,
    thumb: storage.isAllowedUrl(i.thumb) ? i.thumb : i.src,
    ratio: ratio > 0.05 && ratio < 20 ? +ratio.toFixed(4) : 1.5,
    caption: clip(i.caption, 300),
    layout: i.layout === 'half' ? 'half' : 'full'
  };
}
const projectUrls = (p) => [...(p.images || []).flatMap((i) => [i.src, i.thumb]), p.coverFull, p.cover].filter(Boolean);

function applyFields(p, b) {
  p.title = clip(b.title, 120).trim() || p.title || 'Untitled project';
  p.client = clip(b.client, 120).trim();
  p.year = clip(b.year, 10).trim();
  p.category = clip(b.category, 60).trim();
  p.description = clip(b.description, 4000);
  p.accent = ACCENTS.includes(b.accent) ? b.accent : p.accent || 'ember';
  p.published = b.published === true || b.published === 'true';
  p.featured = b.featured === true || b.featured === 'true';
  return p;
}

function applyMedia(p, b) {
  p.images = (Array.isArray(b.images) ? b.images : []).slice(0, 60).map(cleanImage).filter(Boolean);
  let cover = cleanImage(b.cover);
  if (!cover && b.coverFrom) cover = p.images.find((i) => i.src === b.coverFrom) || null;
  if (cover) { p.cover = cover.thumb; p.coverFull = cover.src; p.coverRatio = cover.ratio; }
  else if (!p.cover && p.images[0]) { p.cover = p.images[0].thumb; p.coverFull = p.images[0].src; p.coverRatio = p.images[0].ratio; }
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

if (!IS_VERCEL) {   // on Vercel, static files are served by its CDN
  app.use('/uploads', express.static(storage.UPLOAD_DIR, { maxAge: '30d', immutable: true }));
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
}

const noStore = (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); };

// Admin auth
app.post('/api/admin/login', express.json({ limit: '10kb' }), wrap(async (req, res) => {
  if (!ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin is disabled. Set the ADMIN_PASSWORD environment variable in Vercel (Settings → Environment Variables) and redeploy.' });
  const ip = req.ip;
  const a = attempts.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60 * 1000) { a.n = 0; a.t = Date.now(); }
  if (a.n >= 8) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  if (!safeEqual(req.body && req.body.password, ADMIN_PASSWORD)) {
    a.n++; attempts.set(ip, a);
    await sleep(600);
    return res.status(401).json({ error: 'Incorrect password' });
  }
  attempts.delete(ip);
  const secure = req.secure || IS_VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `hz_session=${makeToken()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}${secure}`);
  res.json({ ok: true });
}));
app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'hz_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/admin/me', noStore, (req, res) =>
  res.json({ admin: isAdmin(req), defaultPassword: ADMIN_PASSWORD === 'changeme', storage: storage.mode, enabled: !!ADMIN_PASSWORD, portfolioUrl: PORTFOLIO_URL }));

// Everything below needs a signed-in admin
app.use('/api/admin', noStore, requireAdmin);

// Upload ONE image per request (the browser sends them one at a time, keeping each request small)
app.post('/api/admin/images', express.raw({ type: 'image/*', limit: '4.5mb' }), wrap(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'No image received' });
  let result;
  try { result = await processImage(req.body); }
  catch (e) {
    if (e.message === storage.NOT_CONFIGURED) return res.status(503).json({ error: e.message });
    console.error(e);
    return res.status(400).json({ error: 'That file could not be read as an image' });
  }
  res.json(result);
}));

app.use('/api/admin', express.json({ limit: '1mb' }));

app.get('/api/admin/projects', wrap(async (req, res) => res.json(await getProjects(true))));

app.post('/api/admin/projects', wrap(async (req, res) => {
  const projects = await getProjects(true);
  const p = applyFields({ id: crypto.randomBytes(6).toString('hex'), createdAt: new Date().toISOString(), order: projects.length ? Math.max(...projects.map((x) => x.order)) + 1 : 0 }, req.body);
  applyMedia(p, req.body);
  if (!p.cover) return res.status(400).json({ error: 'Add at least one image' });
  p.slug = uniqueSlug(slugify(p.title), projects, p.id);
  projects.push(p);
  await setDoc('projects', projects);
  res.json(p);
}));

app.put('/api/admin/projects/:id', wrap(async (req, res) => {
  const projects = await getProjects(true);
  const p = projects.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  const before = projectUrls(p);
  const oldTitle = p.title;
  applyFields(p, req.body);
  if (p.title !== oldTitle) p.slug = uniqueSlug(slugify(p.title), projects, p.id);
  applyMedia(p, req.body);
  await setDoc('projects', projects);
  const after = new Set(projectUrls(p));
  await storage.deleteFiles(before.filter((u) => !after.has(u)));   // remove files no longer used
  res.json(p);
}));

app.patch('/api/admin/projects/:id', wrap(async (req, res) => {
  const projects = await getProjects(true);
  const p = projects.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  if (typeof req.body.published === 'boolean') p.published = req.body.published;
  if (typeof req.body.featured === 'boolean') p.featured = req.body.featured;
  await setDoc('projects', projects);
  res.json(p);
}));

app.post('/api/admin/reorder', wrap(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  const projects = await getProjects(true);
  ids.forEach((id, i) => { const p = projects.find((x) => x.id === id); if (p) p.order = i; });
  await setDoc('projects', projects);
  res.json({ ok: true });
}));

app.delete('/api/admin/projects/:id', wrap(async (req, res) => {
  const projects = await getProjects(true);
  const i = projects.findIndex((x) => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const [p] = projects.splice(i, 1);
  await setDoc('projects', projects);
  await storage.deleteFiles(projectUrls(p));
  res.json({ ok: true });
}));

app.get('/api/admin/site', wrap(async (req, res) => res.json(await getSite(true))));
app.put('/api/admin/site', wrap(async (req, res) => {
  const b = req.body || {};
  const prev = await getSite(true);
  let photo = cleanImage(b.photo);                       // null removes the photo
  if (photo) photo = { src: photo.src, thumb: photo.thumb, ratio: photo.ratio };
  const text = (v, n, fallback) => clip(v, n).trim() || fallback;
  const site = {
    name: text(b.name, 60, 'Hazel'),
    tagline: clip(b.tagline, 120),
    intro: clip(b.intro, 400),
    heroTitle: text(b.heroTitle, 120, DEFAULT_SITE.heroTitle),
    heroAccent: clip(b.heroAccent, 60).trim(),
    about: clip(b.about, 5000),
    services: (Array.isArray(b.services) ? b.services : String(b.services || '').split('\n')).map((s) => clip(s, 60).trim()).filter(Boolean).slice(0, 20),
    workTitle: text(b.workTitle, 60, DEFAULT_SITE.workTitle),
    workIntro: clip(b.workIntro, 300),
    contactTitle: text(b.contactTitle, 80, DEFAULT_SITE.contactTitle),
    contactIntro: clip(b.contactIntro, 400),
    email: clip(b.email, 120).trim(),
    instagram: clip(b.instagram, 200).trim(),
    behance: clip(b.behance, 200).trim(),
    linkedin: clip(b.linkedin, 200).trim(),
    photo
  };
  await setDoc('site', site);
  const keep = new Set(photo ? [photo.src, photo.thumb] : []);
  const old = prev.photo ? [prev.photo.src, prev.photo.thumb] : [];
  await storage.deleteFiles(old.filter((u) => u && !keep.has(u)));   // remove a replaced or removed photo's files
  res.json(site);
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
if (!IS_VERCEL) app.use((req, res) => res.status(404).type('text').send('Not found'));
app.use((err, req, res, next) => {
  if (!(err && err.message === storage.NOT_CONFIGURED)) console.error(err);
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'That file is too large (max 4.5 MB per image after compression).' });
  const msg = err && err.message === storage.NOT_CONFIGURED ? err.message : 'Server error';
  res.status(err && err.message === storage.NOT_CONFIGURED ? 503 : 500).json({ error: msg });
});

module.exports = app;
