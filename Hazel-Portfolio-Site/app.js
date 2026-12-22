// Hazel portfolio: the PUBLIC site. Read-only. There is no admin or upload code in this project.
const express = require('express');
const path = require('path');
const storage = require('./lib/storage');
const SEED_PROJECTS = require('./lib/seed-projects.json');
const { withDefaults, descriptionHtml } = require('./lib/site');

const IS_VERCEL = !!process.env.VERCEL;
const PUBLIC_DIR = path.join(__dirname, 'public');

// short in-memory cache so busy pages don't hit storage on every request
const TTL = 20 * 1000;
const cache = new Map();
async function getDoc(name) {
  const hit = cache.get(name);
  if (hit && storage.mode === 'mongo' && Date.now() - hit.t < TTL) return hit.v;
  const v = await storage.readJSON(name);
  if (v !== null) cache.set(name, { v, t: Date.now() });
  return v;
}
async function getProjects() {
  const list = (await getDoc('projects')) || JSON.parse(JSON.stringify(SEED_PROJECTS)); // before the admin saves anything: samples
  return list.sort((a, b) => a.order - b.order);
}
const getSite = async () => withDefaults(await getDoc('site'));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const cacheHeader = (res) =>
  res.setHeader('Cache-Control', storage.mode === 'mongo' ? 'public, max-age=0, s-maxage=20, stale-while-revalidate=60' : 'no-cache');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// images that live in MongoDB are served from here (filenames are random, so they can be cached for good)
app.get('/uploads/:name', wrap(async (req, res, next) => {
  const f = await storage.getFile(req.params.name);
  if (!f) return next();
  res.setHeader('Content-Type', f.contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(f.data);
}));

if (!IS_VERCEL) {   // on Vercel, static files are served by its CDN
  app.use('/uploads', express.static(storage.UPLOAD_DIR, { maxAge: '30d', immutable: true }));
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
  app.get('/work/:slug', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'project.html')));
}

app.get('/api/site', wrap(async (req, res) => { cacheHeader(res); res.json(await getSite()); }));
app.get('/api/projects', wrap(async (req, res) => {
  cacheHeader(res);
  const list = (await getProjects()).filter((p) => p.published);
  res.json(list.map(({ images, description, ...rest }) => ({ ...rest, imageCount: images.length })));
}));
app.get('/api/projects/:slug', wrap(async (req, res) => {
  cacheHeader(res);
  const list = (await getProjects()).filter((p) => p.published);
  const i = list.findIndex((p) => p.slug === req.params.slug);
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const next = list[(i + 1) % list.length];
  res.json({ ...list[i], descriptionHtml: descriptionHtml(list[i].description), next: list.length > 1 ? { slug: next.slug, title: next.title, cover: next.cover, accent: next.accent } : null });
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
if (!IS_VERCEL) app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

module.exports = app;
