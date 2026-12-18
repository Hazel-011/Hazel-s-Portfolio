// Creates three clearly-labelled sample projects (generated artwork) on first run,
// so the site isn't empty. Delete them from the admin whenever you like.
const fs = require('fs');
const path = require('path');

module.exports = function seed({ UPLOAD_DIR, DATA_DIR, PROJECTS_FILE }) {
  const flag = path.join(DATA_DIR, '.seeded');
  if (fs.existsSync(flag)) return;
  let existing = [];
  try { existing = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8')); } catch {}
  if (existing.length) return fs.writeFileSync(flag, '1');

  const W = 1600, H = 1200;
  const svg = (w, h, inner, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${inner}</svg>`;
  const font = `font-family="Helvetica, Arial, sans-serif"`;
  const art = {
    // Ember Coffee: warm identity
    ember: [
      ['cover', svg(W, H, `<circle cx="800" cy="600" r="330" fill="#ff5b2e"/><circle cx="800" cy="600" r="210" fill="#f6efe6"/><circle cx="800" cy="600" r="90" fill="#1b1410"/><text x="800" y="1020" text-anchor="middle" ${font} font-size="78" font-weight="700" letter-spacing="-3" fill="#1b1410">ember</text>`, '#f6efe6'), 'full'],
      ['mark', svg(W, 900, `<g fill="#f6efe6"><circle cx="800" cy="450" r="260"/></g><circle cx="800" cy="450" r="150" fill="#ff5b2e"/><circle cx="800" cy="450" r="55" fill="#1b1410"/>`, '#1b1410'), 'full'],
      ['type', svg(800, 800, `<text x="70" y="470" ${font} font-size="360" font-weight="700" letter-spacing="-14" fill="#1b1410">Aa</text><text x="74" y="620" ${font} font-size="34" fill="#1b1410" opacity=".7">Primary typeface · Grotesque Bold</text><rect x="74" y="680" width="120" height="20" fill="#ff5b2e"/>`, '#f6efe6'), 'half'],
      ['palette', svg(800, 800, `<rect y="0" width="800" height="270" fill="#ff5b2e"/><rect y="270" width="800" height="270" fill="#1b1410"/><rect y="540" width="800" height="260" fill="#e9d9c3"/><text x="40" y="60" ${font} font-size="26" fill="#fff">Ember  #FF5B2E</text><text x="40" y="330" ${font} font-size="26" fill="#fff">Roast  #1B1410</text><text x="40" y="600" ${font} font-size="26" fill="#1b1410">Crema  #E9D9C3</text>`, '#fff'), 'half']
    ],
    // Northwind: azure logo
    northwind: [
      ['cover', svg(W, H, `<g transform="translate(800 560)"><path d="M-260 180L0 -240 260 180Z" fill="#2f6bff"/><path d="M-130 180L0 -30 130 180Z" fill="#fff"/></g><text x="800" y="1010" text-anchor="middle" ${font} font-size="70" font-weight="600" letter-spacing="14" fill="#fff">NORTHWIND</text>`, '#0b1020'), 'full'],
      ['lockup', svg(W, 900, `<g transform="translate(560 450) scale(.7)"><path d="M-260 180L0 -240 260 180Z" fill="#2f6bff"/><path d="M-130 180L0 -30 130 180Z" fill="#0b1020"/></g><text x="760" y="490" ${font} font-size="110" font-weight="600" letter-spacing="-3" fill="#0b1020">Northwind</text><text x="764" y="560" ${font} font-size="32" letter-spacing="10" fill="#2f6bff">STUDIO</text>`, '#fff'), 'full'],
      ['card', svg(800, 800, `<rect x="90" y="190" width="620" height="380" rx="18" fill="#0b1020"/><path d="M130 270L170 205 210 270Z" fill="#2f6bff"/><text x="130" y="480" ${font} font-size="34" font-weight="600" fill="#fff">Alex North</text><text x="130" y="525" ${font} font-size="22" fill="#9db4ff">alex@northwind.studio</text>`, '#dfe6ff'), 'half'],
      ['pattern', svg(800, 800, Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => `<path d="M${40 + c * 150} ${190 + r * 150}l40 -70 40 70z" fill="${(r + c) % 2 ? '#fff' : '#2f6bff'}"/>`).join('')).join(''), '#0b1020'), 'half']
    ],
    // Marlow: violet packaging
    marlow: [
      ['cover', svg(W, H, `<rect x="560" y="250" width="480" height="700" rx="30" fill="#8b5cf6"/><rect x="560" y="250" width="480" height="140" rx="30" fill="#6d3fe0"/><circle cx="800" cy="640" r="130" fill="#f3ecff"/><text x="800" y="660" text-anchor="middle" ${font} font-size="56" font-weight="700" fill="#2a1466">M&amp;Co</text><text x="800" y="860" text-anchor="middle" ${font} font-size="28" letter-spacing="8" fill="#f3ecff">BOTANICAL TEA</text>`, '#f3ecff'), 'full'],
      ['range', svg(W, 900, [['#8b5cf6', 380], ['#ff3d8b', 800], ['#ffc21a', 1220]].map(([c, x]) => `<rect x="${x - 150}" y="180" width="300" height="540" rx="24" fill="${c}"/><circle cx="${x}" cy="450" r="85" fill="#fff"/><text x="${x}" y="466" text-anchor="middle" ${font} font-size="40" font-weight="700" fill="#2a1466">M&amp;Co</text>`).join(''), '#f3ecff'), 'full'],
      ['label', svg(800, 800, `<circle cx="400" cy="400" r="270" fill="#2a1466"/><circle cx="400" cy="400" r="235" fill="none" stroke="#f3ecff" stroke-width="3" stroke-dasharray="4 10"/><text x="400" y="425" text-anchor="middle" ${font} font-size="120" font-weight="700" fill="#f3ecff">M&amp;Co</text>`, '#8b5cf6'), 'half'],
      ['type', svg(800, 800, `<text x="60" y="450" ${font} font-size="330" font-weight="700" letter-spacing="-12" fill="#2a1466">Rg</text><text x="64" y="590" ${font} font-size="32" fill="#2a1466" opacity=".7">Secondary typeface · Rounded Grotesque</text>`, '#f3ecff'), 'half']
    ]
  };

  const meta = [
    { key: 'ember', title: 'Ember Coffee Roasters', client: 'Ember Coffee', year: '2026', category: 'Identity', accent: 'ember', featured: true,
      description: 'Sample project. A warm, confident identity for a small-batch roaster: a simple ring mark that doubles as a cup, a bold grotesque wordmark and a palette pulled straight from the roast.\n\nReplace this with your own work, or delete it from the admin.' },
    { key: 'northwind', title: 'Northwind Studio', client: 'Northwind', year: '2025', category: 'Logo', accent: 'azure', featured: true,
      description: 'Sample project. A geometric logo for an architecture studio: a mountain peak cut from a single triangle, with a flexible lockup and a pattern system for stationery.\n\nReplace this with your own work, or delete it from the admin.' },
    { key: 'marlow', title: 'Marlow & Co. Tea', client: 'Marlow & Co.', year: '2025', category: 'Packaging', accent: 'violet', featured: false,
      description: 'Sample project. Packaging for a botanical tea range: colour-coded tins, a seal-style label and a rounded typeface that feels friendly, not fussy.\n\nReplace this with your own work, or delete it from the admin.' }
  ];

  const projects = meta.map((m, idx) => {
    const files = art[m.key].map(([name, content, layout], i) => {
      const file = `sample-${m.key}-${name}.svg`;
      fs.writeFileSync(path.join(UPLOAD_DIR, file), content);
      const w = +/width="(\d+)"/.exec(content)[1], h = +/height="(\d+)"/.exec(content)[1];
      return { src: `/uploads/${file}`, thumb: `/uploads/${file}`, ratio: +(w / h).toFixed(4), caption: '', layout, name };
    });
    const cover = files[0];
    return {
      id: `sample${idx}`, slug: m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      title: m.title, client: m.client, year: m.year, category: m.category, description: m.description,
      accent: m.accent, published: true, featured: m.featured, order: idx, createdAt: new Date().toISOString(),
      cover: cover.thumb, coverFull: cover.src, coverRatio: cover.ratio,
      images: files.map(({ name, ...rest }) => rest)
    };
  });
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2));
  fs.writeFileSync(flag, '1');
};
