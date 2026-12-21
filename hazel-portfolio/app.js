// Hazel portfolio: the PUBLIC site. Read-only. There is no admin or upload code in this project.
const express = require('express');
const path = require('path');
const storage = require('./lib/storage');
const SEED_PROJECTS = require('./lib/seed-projects.json');

const IS_VERCEL = !!process.env.VERCEL;
const PUBLIC_DIR = path.join(__dirname, 'public');

const DEFAULT_SITE = {
  name: 'Hazel',
  tagline: 'Visual identity & brand design',
  intro: 'I help brands find a clear, memorable look and the system to keep it consistent everywhere it shows up.',
  about: "For me, branding is more than a logo. It's the feeling people get when they see your business, the story they remember, and the reason they choose you over everyone else.\n\nI specialise in helping brands find their voice visually. Whether you're starting from scratch or refreshing an existing brand, I work closely with you to understand your goals, your audience, and your values — then translate that into a clean, timeless, and distinctive identity.\n\nMy work covers logo design, brand guidelines, colour and typography systems, social media visuals, and packaging direction — everything you need to show up consistently and confidently.\n\nMy approach is simple: listen first, design with intention, and create work that lasts. I love working with people who care about their brand as much as I do.\n\nLet's build something that truly feels like you.",
  whatsapp: '07063944343',
  services: ['Brand strategy', 'Logo & identity', 'Visual systems', 'Packaging', 'Brand guidelines', 'Print & digital collateral'],
  email: 'preciousmakinde6@gmail.com',
  instagram: '',
  behance: '',
  linkedin: '',
  heroTitle: 'Brands that feel inevitable.',
  heroAccent: 'inevitable.',
  workTitle: 'My Projects',
  workIntro: 'Identities, systems and the details in between.',
  contactTitle: "Let's make\nsomething.",
  contactIntro: "Tell me about your brand and where it's headed. I reply within a couple of working days.",
  photo: null,
  ...{"heroHeadline": "Hey! I’m Hazel, a Visual & Brand Identity Designer.", "heroIntro": "I love turning ideas into identities with a point of view: thoughtful in strategy, striking to look at and unmistakably yours.", "badgeTitle": "Brand identity", "badgeText": "Strategy first, then the visuals.", "servicesTitle": "What I do", "skillsTitle": "My skills", "aboutHeading": "The person behind the brands.", "heroPhoto": {"src": "/assets/hero.jpg", "thumb": "/assets/hero.jpg", "ratio": 0.75}, "nav": [{"title": "Home", "text": "/"}, {"title": "My Projects", "text": "/work"}, {"title": "About", "text": "/about"}, {"title": "Contact", "text": "/contact"}], "serviceItems": [{"title": "Branding & Packaging Design", "text": "Creating distinctive visual identities and thoughtful packaging that communicate a brand’s personality and values."}, {"title": "Social Media Design", "text": "Creating cohesive, visually engaging social media graphics that strengthen a brand’s online presence."}, {"title": "Flyer & Promotional Design", "text": "Designing attractive and effective promotional materials for campaigns, events and marketing communications."}], "skills": [{"title": "Typography"}, {"title": "Colour Theory"}, {"title": "Logo Design"}, {"title": "Layout & Composition"}, {"title": "Brand Strategy & Positioning"}, {"title": "Social Media Design"}, {"title": "Product Mockups"}]}
};

// short in-memory cache so busy pages don't hit storage on every request
const TTL = 20 * 1000;
const cache = new Map();
async function getDoc(name) {
  const hit = cache.get(name);
  if (hit && storage.mode === 'blob' && Date.now() - hit.t < TTL) return hit.v;
  const v = await storage.readJSON(name);
  if (v !== null) cache.set(name, { v, t: Date.now() });
  return v;
}
async function getProjects() {
  const list = (await getDoc('projects')) || JSON.parse(JSON.stringify(SEED_PROJECTS)); // before the admin saves anything: samples
  return list.sort((a, b) => a.order - b.order);
}
const getSite = async () => ({ ...DEFAULT_SITE, ...((await getDoc('site')) || {}) });

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const cacheHeader = (res) =>
  res.setHeader('Cache-Control', storage.mode === 'blob' ? 'public, max-age=0, s-maxage=20, stale-while-revalidate=60' : 'no-cache');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

if (!IS_VERCEL) {   // on Vercel, static files are served by its CDN
  app.use('/uploads', express.static(storage.UPLOAD_DIR, { maxAge: '30d', immutable: true }));
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
  app.get('/work/:slug', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'project.html')));
}

app.get('/api/site', wrap(async (req, res) => { cacheHeader(res); res.json(await getSite()); }));
app.get('/api/projects', wrap(async (req, res) => {
  cacheHeader(res);
  const list = (await getProjects()).filter((p) => p.published);
  res.json(list.map(({ images, ...rest }) => ({ ...rest, imageCount: images.length })));
}));
app.get('/api/projects/:slug', wrap(async (req, res) => {
  cacheHeader(res);
  const list = (await getProjects()).filter((p) => p.published);
  const i = list.findIndex((p) => p.slug === req.params.slug);
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const next = list[(i + 1) % list.length];
  res.json({ ...list[i], next: list.length > 1 ? { slug: next.slug, title: next.title, cover: next.cover, accent: next.accent } : null });
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
if (!IS_VERCEL) app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

module.exports = app;
