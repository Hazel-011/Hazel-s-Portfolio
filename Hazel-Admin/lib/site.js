// Site content model, shared by the portfolio and the admin (this file is identical in both projects).
// Everything the public site shows lives here, so everything can be edited from the admin.

const DEFAULT_SITE = {
  name: 'Hazel',
  footerText: '',

  nav: [
    { label: 'Home', href: '/' },
    { label: 'Projects', href: '/work' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' }
  ],

  // Home: hero
  tagline: 'Brand identity & visual design',
  heroTitle: "Hey! I'm Hazel, a Visual & Brand Identity Designer.",
  heroAccent: 'Hazel',
  intro:
    'Brand identity is my passion. I design thoughtful, strategic and visually compelling identities that give businesses a face people trust, remember and talk about.',
  heroButtons: [
    { label: 'View projects', href: '/work' },
    { label: 'Say hello', href: '/contact' }
  ],
  heroImage: { src: '/samples/hazel-portrait.jpg', thumb: '/samples/hazel-portrait.jpg', ratio: 0.75 },
  heroCardShow: true,
  heroCardTitle: "Let's create something",
  heroCardText: 'Have a brand in mind? Tell me about it.',
  heroCardHref: '/contact',

  // Home: services
  servicesTitle: 'What I Do',
  servicesIntro: 'Three ways I help brands look as good as they sound.',
  serviceItems: [
    {
      title: 'Branding & Packaging Design',
      description: "Creating distinctive visual identities and thoughtful packaging that communicate a brand's personality and values.",
      accent: 'ember',
      icon: 'brand'
    },
    {
      title: 'Social Media Design',
      description: "Creating cohesive, visually engaging social media graphics that strengthen a brand's online presence.",
      accent: 'azure',
      icon: 'social'
    },
    {
      title: 'Flyer & Promotional Design',
      description: 'Designing attractive and effective promotional materials for campaigns, events and marketing communications.',
      accent: 'violet',
      icon: 'flyer'
    }
  ],

  // Skills: one list, used on Home and About
  skillsTitle: 'My Skills',
  skillsIntro: 'The craft and instincts I bring to every project.',
  skillItems: [
    { name: 'Typography' },
    { name: 'Colour Theory' },
    { name: 'Logo Design' },
    { name: 'Layout & Composition' },
    { name: 'Brand Strategy & Positioning' },
    { name: 'Social Media Design' },
    { name: 'Product Mockups' }
  ],

  // About
  aboutHeading: "Hello, I'm Hazel.",
  aboutAccent: 'Hazel.',
  about:
    "<p>I'm Hazel, a visual and brand identity designer who believes a brand should look like it means something.</p>" +
    '<p>I work with founders, small teams and growing businesses to turn what they stand for into a distinctive identity: a logo, a colour and type system, packaging, and the everyday pieces that carry it out into the world. Every decision starts with strategy and ends with something you can be proud to put your name on.</p>' +
    '<p>My process is simple. Listen closely, find the idea worth building on, and design with care from the first sketch to the final mockup.</p>',
  aboutQuote: "Listen closely. Strip away what isn't needed. Design something that feels inevitable.",
  photo: null, // About photo. When empty, the hero image is used.
  aboutCtaTitle: "Let's build something distinctive.",
  aboutCtaLabel: 'Start a project',
  aboutCtaHref: '/contact',

  // Other pages
  workTitle: 'Projects',
  workIntro: 'Identities, systems and the details in between.',
  contactTitle: "Let's make\nsomething.",
  contactIntro: "Tell me about your brand and where it's headed. I reply within a couple of working days.",
  email: 'hello@example.com',
  phone: '',
  location: '',
  socials: []
};

// Wording that earlier versions saved as the default. If a stored value is exactly one of these,
// it was never edited by hand, so the new default replaces it.
const LEGACY = {
  tagline: ['Visual identity & brand design'],
  heroTitle: ['Brands that feel inevitable.'],
  heroAccent: ['inevitable.'],
  intro: ['I help brands find a clear, memorable look and the system to keep it consistent everywhere it shows up.'],
  workTitle: ['Work'],
  about: [
    "I'm Hazel, a visual identity and brand designer. I work with founders and small teams to turn what a business stands for into a logo, a colour and type system, and the everyday pieces that bring it to life.\n\nMy approach is simple: listen closely, strip away what isn't needed, and design something that feels inevitable."
  ]
};

// ---------- rich text ----------
const ALLOWED_TAGS = { p: 'p', br: 'br', strong: 'strong', b: 'strong', em: 'em', i: 'em', a: 'a', ul: 'ul', ol: 'ol', li: 'li', div: 'p' };
const VOID = new Set(['br']);
const escText = (s) => String(s).replace(/&(?!#?\w{1,8};)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A link target is kept only if it is http(s), mailto, tel, a page on this site, or an anchor.
function safeHref(v) {
  let s = String(v || '').trim().slice(0, 500);
  if (!s) return '';
  if (/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s)) return s;
  if (!/[\s:]/.test(s) && /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(s)) return 'https://' + s; // "instagram.com/hazel"
  return '';
}

const plainToHtml = (t) =>
  String(t || '')
    .split(/\n{2,}/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => `<p>${escText(x).replace(/\n/g, '<br>')}</p>`)
    .join('');

// Keeps only a small set of formatting tags. Anything else is dropped, and its text is kept.
function sanitizeHtml(input) {
  const src = String(input || '').slice(0, 20000);
  if (!/<[a-z!/]/i.test(src)) return plainToHtml(src);
  const parts = src.replace(/<(script|style)[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '').split(/(<[^>]*>)/);
  const stack = [];
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    const m = /^<\s*(\/?)\s*([a-z0-9]+)([^>]*)>$/i.exec(part);
    if (!m) { out += part.startsWith('<') ? '' : escText(part); continue; }
    const name = ALLOWED_TAGS[m[2].toLowerCase()];
    if (!name) continue;
    if (m[1]) {
      const at = stack.lastIndexOf(name);
      if (at < 0 || VOID.has(name)) continue;
      while (stack.length > at) out += `</${stack.pop()}>`;
    } else if (name === 'br') {
      out += '<br>';
    } else if (name === 'a') {
      const h = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[3] || '');
      const href = h ? safeHref((h[1] ?? h[2] ?? h[3] ?? '').replace(/&amp;/g, '&')) : '';
      if (!href) continue;
      stack.push('a');
      out += `<a href="${escAttr(href)}"${/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : ''}>`;
    } else {
      if ((name === 'p' || name === 'ul' || name === 'ol') && stack[stack.length - 1] === 'p') out += `</${stack.pop()}>`;
      stack.push(name);
      out += `<${name}>`;
    }
  }
  while (stack.length) out += `</${stack.pop()}>`;
  return out.replace(/<p>(\s|<br>)*<\/p>/g, '');
}

// ---------- reading stored content ----------
const isList = (v) => Array.isArray(v);

function withDefaults(stored) {
  const s = stored && typeof stored === 'object' ? stored : {};
  const out = JSON.parse(JSON.stringify(DEFAULT_SITE));
  for (const key of Object.keys(DEFAULT_SITE)) {
    if (s[key] === undefined) continue;
    if (typeof s[key] === 'string' && (LEGACY[key] || []).includes(s[key])) continue;
    out[key] = s[key];
  }
  // content saved by earlier versions
  if (s.socials === undefined) {
    out.socials = [['Instagram', s.instagram], ['Behance', s.behance], ['LinkedIn', s.linkedin]]
      .filter(([, url]) => url)
      .map(([label, url]) => ({ label, url }));
  }
  for (const k of ['nav', 'serviceItems', 'skillItems']) if (!isList(out[k]) || (k === 'nav' && !out[k].length)) out[k] = DEFAULT_SITE[k];
  for (const k of ['heroButtons', 'socials']) if (!isList(out[k])) out[k] = DEFAULT_SITE[k];
  out.about = sanitizeHtml(out.about);
  delete out.services; delete out.instagram; delete out.behance; delete out.linkedin;
  return out;
}

// A project description can be old plain text or rich text. Public pages always get safe HTML.
const descriptionHtml = (d) => sanitizeHtml(d);

module.exports = { DEFAULT_SITE, withDefaults, sanitizeHtml, safeHref, descriptionHtml, plainToHtml };
