// Checks and cleans everything the admin sends for the site content before it is saved.
const { DEFAULT_SITE, sanitizeHtml, safeHref } = require('./site');
const storage = require('./storage');

const ACCENTS = ['ember', 'azure', 'lime', 'violet', 'rose', 'sun'];
const ICONS = ['brand', 'social', 'flyer', 'layers', 'type', 'sparkle'];
const clip = (v, n) => String(v ?? '').slice(0, n);
const text = (v, n, fallback = '') => clip(v, n).trim() || fallback;
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);

function cleanImg(i) {
  if (!i || !storage.isAllowedUrl(i.src)) return null;
  const ratio = Number(i.ratio);
  return {
    src: i.src,
    thumb: storage.isAllowedUrl(i.thumb) ? i.thumb : i.src,
    ratio: ratio > 0.05 && ratio < 20 ? +ratio.toFixed(4) : 1
  };
}

function cleanSite(input, prev) {
  const b = { ...prev, ...(input || {}) };
  const D = DEFAULT_SITE;
  const nav = list(b.nav, 8).map((l) => ({ label: text(l && l.label, 40), href: safeHref(l && l.href) })).filter((l) => l.label && l.href);
  return {
    name: text(b.name, 60, D.name),
    footerText: clip(b.footerText, 160).trim(),
    nav: nav.length ? nav : D.nav,

    tagline: clip(b.tagline, 120).trim(),
    heroTitle: text(b.heroTitle, 160, D.heroTitle),
    heroAccent: clip(b.heroAccent, 80).trim(),
    intro: clip(b.intro, 600).trim(),
    heroButtons: list(b.heroButtons, 3).map((l) => ({ label: text(l && l.label, 40), href: safeHref(l && l.href) || '/' })).filter((l) => l.label),
    heroImage: cleanImg(b.heroImage),
    heroCardShow: b.heroCardShow !== false && b.heroCardShow !== 'false',
    heroCardTitle: clip(b.heroCardTitle, 60).trim(),
    heroCardText: clip(b.heroCardText, 140).trim(),
    heroCardHref: safeHref(b.heroCardHref) || '/contact',

    servicesTitle: text(b.servicesTitle, 60, D.servicesTitle),
    servicesIntro: clip(b.servicesIntro, 240).trim(),
    serviceItems: list(b.serviceItems, 12).map((s) => ({
      title: text(s && s.title, 80),
      description: clip(s && s.description, 400).trim(),
      accent: ACCENTS.includes(s && s.accent) ? s.accent : '',
      icon: ICONS.includes(s && s.icon) ? s.icon : ''
    })).filter((s) => s.title),

    skillsTitle: text(b.skillsTitle, 60, D.skillsTitle),
    skillsIntro: clip(b.skillsIntro, 240).trim(),
    skillItems: list(b.skillItems, 40).map((s) => ({ name: text(s && s.name, 60) })).filter((s) => s.name),

    aboutHeading: text(b.aboutHeading, 120, D.aboutHeading),
    aboutAccent: clip(b.aboutAccent, 80).trim(),
    about: sanitizeHtml(clip(b.about, 20000)),
    aboutQuote: clip(b.aboutQuote, 300).trim(),
    photo: cleanImg(b.photo),
    aboutCtaTitle: text(b.aboutCtaTitle, 100, D.aboutCtaTitle),
    aboutCtaLabel: text(b.aboutCtaLabel, 40, D.aboutCtaLabel),
    aboutCtaHref: safeHref(b.aboutCtaHref) || '/contact',

    workTitle: text(b.workTitle, 60, D.workTitle),
    workIntro: clip(b.workIntro, 300).trim(),
    contactTitle: text(b.contactTitle, 80, D.contactTitle),
    contactIntro: clip(b.contactIntro, 400).trim(),
    email: clip(b.email, 120).trim(),
    phone: clip(b.phone, 40).trim(),
    location: clip(b.location, 80).trim(),
    socials: list(b.socials, 10).map((s) => ({ label: text(s && s.label, 40), url: /^(https?:\/\/|mailto:|tel:)/i.test(safeHref(s && s.url)) ? safeHref(s.url) : '' }))
      .map((s) => ({ ...s, label: s.label || s.url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0] })).filter((s) => s.url)
  };
}

module.exports = { cleanSite };
