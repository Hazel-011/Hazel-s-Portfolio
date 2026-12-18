// Hazel portfolio server: public site + password-protected admin + image uploads
const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme';
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const SITE_FILE = path.join(DATA_DIR, 'site.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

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
  linkedin: ''
};

const readJSON = (file, fallback) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
};
const writeJSON = (file, data) => {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
};

if (!fs.existsSync(SITE_FILE)) writeJSON(SITE_FILE, DEFAULT_SITE);
if (!fs.existsSync(PROJECTS_FILE)) writeJSON(PROJECTS_FILE, []);

require('./seed')({ UPLOAD_DIR, DATA_DIR, PROJECTS_FILE });

const getProjects = () => readJSON(PROJECTS_FILE, []).sort((a, b) => a.order - b.order);
const getSite = () => ({ ...DEFAULT_SITE, ...readJSON(SITE_FILE, {}) });

const slugify = (s) =>
  String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
const uniqueSlug = (base, projects, selfId) => {
  let slug = base, i = 2;
  while (projects.some((p) => p.slug === slug && p.id !== selfId)) slug = `${base}-${i++}`;
  return slug;
};
const ACCENTS = ['ember', 'azure', 'lime', 'violet', 'rose', 'sun'];
const clip = (v, n) => String(v ?? '').slice(0, n);

// ---------- auth (single admin, in-memory sessions) ----------
const sessions = new Map();
const SESSION_MS = 1000 * 60 * 60 * 12;
const attempts = new Map();

const parseCookies = (req) =>
  Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=').map(decodeURIComponent)).filter((p) => p[0]));

const isAdmin = (req) => {
  const t = parseCookies(req).hz_session;
  const s = t && sessions.get(t);
  if (!s) return false;
  if (s < Date.now()) { sessions.delete(t); return false; }
  return true;
};
const requireAdmin = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'Not signed in' }));

const safeEqual = (a, b) => {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};

// ---------- uploads ----------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024, files: 40 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif|avif|tiff)$/.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG, WebP, GIF, AVIF or TIFF images are allowed'));
  }
});

async function saveImage(file) {
  const id = crypto.randomBytes(8).toString('hex');
  const full = `${id}.webp`;
  const thumb = `${id}-thumb.webp`;
  const img = sharp(file.buffer, { failOn: 'none' }).rotate();
  const meta = await img.metadata();
  await img.clone().resize({ width: 2400, withoutEnlargement: true }).webp({ quality: 86 }).toFile(path.join(UPLOAD_DIR, full));
  await img.clone().resize({ width: 900, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(UPLOAD_DIR, thumb));
  const ratio = meta.width && meta.height ? +(meta.width / meta.height).toFixed(4) : 1.5;
  return { src: `/uploads/${full}`, thumb: `/uploads/${thumb}`, ratio };
}

function removeImageFiles(img) {
  for (const u of [img && img.src, img && img.thumb]) {
    if (!u || !u.startsWith('/uploads/')) continue;
    const f = path.join(UPLOAD_DIR, path.basename(u));
    if (fs.existsSync(f) && !path.basename(u).startsWith('sample-')) fs.unlink(f, () => {});
  }
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

// Public API
app.get('/api/site', (req, res) => res.json(getSite()));
app.get('/api/projects', (req, res) => {
  const list = getProjects().filter((p) => p.published);
  res.json(list.map(({ images, ...rest }) => ({ ...rest, imageCount: images.length })));
});
app.get('/api/projects/:slug', (req, res) => {
  const list = getProjects().filter((p) => p.published);
  const i = list.findIndex((p) => p.slug === req.params.slug);
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const next = list[(i + 1) % list.length];
  res.json({ ...list[i], next: list.length > 1 ? { slug: next.slug, title: next.title, cover: next.cover, accent: next.accent } : null });
});

// Pretty URL for project pages
app.get('/work/:slug', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'project.html')));

// Admin auth
app.post('/api/admin/login', (req, res) => {
  const ip = req.ip;
  const a = attempts.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60 * 1000) { a.n = 0; a.t = Date.now(); }
  if (a.n >= 8) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  if (!safeEqual(req.body && req.body.password, ADMIN_PASSWORD)) {
    a.n++; attempts.set(ip, a);
    return res.status(401).json({ error: 'Incorrect password' });
  }
  attempts.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  res.setHeader('Set-Cookie', `hz_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
  res.json({ ok: true });
});
app.post('/api/admin/logout', (req, res) => {
  const t = parseCookies(req).hz_session;
  if (t) sessions.delete(t);
  res.setHeader('Set-Cookie', 'hz_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/admin/me', (req, res) => res.json({ admin: isAdmin(req), defaultPassword: ADMIN_PASSWORD === 'changeme' }));

// Admin projects
app.get('/api/admin/projects', requireAdmin, (req, res) => res.json(getProjects()));

const fields = upload.fields([{ name: 'cover', maxCount: 1 }, { name: 'images', maxCount: 40 }]);
const runUpload = (req, res, next) => fields(req, res, (err) => (err ? res.status(400).json({ error: err.message }) : next()));

function applyFields(p, body) {
  p.title = clip(body.title, 120).trim() || p.title || 'Untitled project';
  p.client = clip(body.client, 120).trim();
  p.year = clip(body.year, 10).trim();
  p.category = clip(body.category, 60).trim();
  p.description = clip(body.description, 4000);
  p.accent = ACCENTS.includes(body.accent) ? body.accent : p.accent || 'ember';
  p.published = body.published === 'true' || body.published === true;
  p.featured = body.featured === 'true' || body.featured === true;
  return p;
}

app.post('/api/admin/projects', requireAdmin, runUpload, async (req, res) => {
  try {
    const projects = getProjects();
    const p = applyFields({ id: crypto.randomBytes(6).toString('hex'), images: [], createdAt: new Date().toISOString(), order: projects.length ? Math.max(...projects.map((x) => x.order)) + 1 : 0 }, req.body);
    p.slug = uniqueSlug(slugify(p.title), projects, p.id);
    const imgFiles = (req.files && req.files.images) || [];
    const coverFile = req.files && req.files.cover && req.files.cover[0];
    if (coverFile) { const c = await saveImage(coverFile); p.cover = c.thumb; p.coverFull = c.src; p.coverRatio = c.ratio; }
    const captions = [].concat(req.body.newCaptions || []);
    const layouts = [].concat(req.body.newLayouts || []);
    for (let i = 0; i < imgFiles.length; i++) {
      const s = await saveImage(imgFiles[i]);
      p.images.push({ ...s, caption: clip(captions[i], 300), layout: layouts[i] === 'half' ? 'half' : 'full' });
    }
    if (!p.cover && p.images[0]) { p.cover = p.images[0].thumb; p.coverFull = p.images[0].src; p.coverRatio = p.images[0].ratio; }
    projects.push(p);
    writeJSON(PROJECTS_FILE, projects);
    res.json(p);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not save project: ' + e.message }); }
});

app.put('/api/admin/projects/:id', requireAdmin, runUpload, async (req, res) => {
  try {
    const projects = getProjects();
    const p = projects.find((x) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: 'Not found' });
    const oldTitle = p.title;
    applyFields(p, req.body);
    if (p.title !== oldTitle) p.slug = uniqueSlug(slugify(p.title), projects, p.id);

    // existing gallery: JSON array of {src, caption, layout} in the new order (omitted ones are deleted)
    if (req.body.gallery) {
      const wanted = JSON.parse(req.body.gallery);
      const byId = new Map(p.images.map((i) => [i.src, i]));
      const kept = [];
      for (const w of wanted) {
        const cur = byId.get(w.src);
        if (cur) { kept.push({ ...cur, caption: clip(w.caption, 300), layout: w.layout === 'half' ? 'half' : 'full' }); byId.delete(w.src); }
      }
      byId.forEach((img) => { if (img.src !== p.coverFull) removeImageFiles(img); });
      p.images = kept;
    }
    const coverFile = req.files && req.files.cover && req.files.cover[0];
    if (coverFile) {
      const c = await saveImage(coverFile);
      if (p.coverFull && !p.images.some((i) => i.src === p.coverFull)) removeImageFiles({ src: p.coverFull, thumb: p.cover });
      p.cover = c.thumb; p.coverFull = c.src; p.coverRatio = c.ratio;
    }
    const imgFiles = (req.files && req.files.images) || [];
    const captions = [].concat(req.body.newCaptions || []);
    const layouts = [].concat(req.body.newLayouts || []);
    const added = [];
    for (let i = 0; i < imgFiles.length; i++) {
      const s = await saveImage(imgFiles[i]);
      const entry = { ...s, caption: clip(captions[i], 300), layout: layouts[i] === 'half' ? 'half' : 'full' };
      p.images.push(entry);
      added.push(entry);
    }
    // final order across existing + newly added images: ["/uploads/x.webp", "new:0", ...]
    if (req.body.order) {
      try {
        const tokens = JSON.parse(req.body.order);
        const bySrc = new Map(p.images.map((i) => [i.src, i]));
        const ordered = [];
        for (const t of tokens) {
          const img = typeof t === 'string' && t.startsWith('new:') ? added[+t.slice(4)] : bySrc.get(t);
          if (img && !ordered.includes(img)) ordered.push(img);
        }
        p.images.forEach((i) => { if (!ordered.includes(i)) ordered.push(i); });
        p.images = ordered;
      } catch { /* keep default order */ }
    }
    if (req.body.coverFrom && p.images.some((i) => i.src === req.body.coverFrom)) {
      const i = p.images.find((x) => x.src === req.body.coverFrom);
      p.cover = i.thumb; p.coverFull = i.src; p.coverRatio = i.ratio;
    }
    if (!p.cover && p.images[0]) { p.cover = p.images[0].thumb; p.coverFull = p.images[0].src; p.coverRatio = p.images[0].ratio; }
    writeJSON(PROJECTS_FILE, projects);
    res.json(p);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not update project: ' + e.message }); }
});

app.patch('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const projects = getProjects();
  const p = projects.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  if (typeof req.body.published === 'boolean') p.published = req.body.published;
  if (typeof req.body.featured === 'boolean') p.featured = req.body.featured;
  writeJSON(PROJECTS_FILE, projects);
  res.json(p);
});

app.post('/api/admin/reorder', requireAdmin, (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  const projects = getProjects();
  ids.forEach((id, i) => { const p = projects.find((x) => x.id === id); if (p) p.order = i; });
  writeJSON(PROJECTS_FILE, projects);
  res.json({ ok: true });
});

app.delete('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const projects = getProjects();
  const i = projects.findIndex((x) => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const [p] = projects.splice(i, 1);
  p.images.forEach(removeImageFiles);
  if (p.coverFull) removeImageFiles({ src: p.coverFull, thumb: p.cover });
  writeJSON(PROJECTS_FILE, projects);
  res.json({ ok: true });
});

// Admin site settings
app.get('/api/admin/site', requireAdmin, (req, res) => res.json(getSite()));
app.put('/api/admin/site', requireAdmin, (req, res) => {
  const b = req.body || {};
  const site = {
    name: clip(b.name, 60).trim() || 'Hazel',
    tagline: clip(b.tagline, 120),
    intro: clip(b.intro, 400),
    about: clip(b.about, 5000),
    services: (Array.isArray(b.services) ? b.services : String(b.services || '').split('\n')).map((s) => clip(s, 60).trim()).filter(Boolean).slice(0, 20),
    email: clip(b.email, 120).trim(),
    instagram: clip(b.instagram, 200).trim(),
    behance: clip(b.behance, 200).trim(),
    linkedin: clip(b.linkedin, 200).trim()
  };
  writeJSON(SITE_FILE, site);
  res.json(site);
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

app.listen(PORT, () => {
  console.log(`\n  Hazel portfolio running at http://localhost:${PORT}`);
  console.log(`  Admin: http://localhost:${PORT}/admin`);
  if (ADMIN_PASSWORD === 'changeme') console.log('  ⚠  Using the default admin password "changeme". Set ADMIN_PASSWORD before going live.\n');
});
