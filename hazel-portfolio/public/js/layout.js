// Shared layout: header, footer, theme toggle, hamburger menu, helpers
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sitePromise = fetch('/api/site').then((r) => r.json()).catch(() => ({ name: 'Hazel', email: '' }));

  const page = document.body.dataset.page || '';
  const links = [
    ['home', '/', 'Home'],
    ['work', '/work', 'My Projects'],
    ['about', '/about', 'About'],
    ['contact', '/contact', 'Contact']
  ];

  const icon = {
    sun: '<svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
    moon: '<svg class="moon" viewBox="0 0 24 24"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>'
  };

  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="wrap">
      <a class="brand" href="/" aria-label="Hazel, home"><span class="logo-mark" role="img" aria-label="Hazel logo"></span><span class="brand-name">Hazel</span></a>
      <nav class="nav" id="site-nav" aria-label="Main">
        ${links.map(([k, href, label]) => `<a class="nav-link" href="${href}"${page === k ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      </nav>
      <div class="header-actions">
        <button class="icon-btn theme-toggle" type="button" aria-label="Toggle dark and light mode" title="Toggle theme">${icon.sun}${icon.moon}</button>
        <button class="icon-btn menu-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span></span></button>
      </div>
    </div>`;
  document.body.prepend(header);

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="wrap">
      <a class="footer-brand" href="/"><span class="logo-mark" aria-hidden="true"></span><span class="brand-name">Hazel</span></a>
      <div class="palette" aria-hidden="true"><i style="background:var(--ember)"></i><i style="background:var(--azure)"></i><i style="background:var(--lime)"></i><i style="background:var(--violet)"></i><i style="background:var(--rose)"></i><i style="background:var(--sun)"></i></div>
      <div class="footer-links" id="footer-links"></div>
      <span>&copy; ${new Date().getFullYear()} <span class="brand-name">Hazel</span></span>
    </div>`;
  document.body.append(footer);

  // theme
  const root = document.documentElement;
  const setTheme = (t) => { root.dataset.theme = t; try { localStorage.setItem('hz-theme', t); } catch (e) {} };
  header.querySelector('.theme-toggle').addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let saved = null; try { saved = localStorage.getItem('hz-theme'); } catch (err) {}
    if (!saved) root.dataset.theme = e.matches ? 'dark' : 'light';
  });

  // hamburger
  const menuBtn = header.querySelector('.menu-btn');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  header.querySelectorAll('.nav-link').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 821px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  // header border on scroll
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  // reveal on scroll
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' })
    : null;
  const observe = (scope = document) => scope.querySelectorAll('.reveal:not(.in)').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

  const cardHTML = (p, i = 0, wide = false) => `
    <a class="card reveal${wide ? ' wide' : ''}" href="/work/${esc(p.slug)}" data-accent="${esc(p.accent)}" style="transition-delay:${Math.min(i % 2, 1) * 80}ms">
      <div class="card-media">
        <img src="${esc(p.cover)}" alt="${esc(p.title)}${p.client ? ', ' + esc(p.client) : ''}" loading="lazy" decoding="async">
        <span class="card-badge">${esc(p.category || 'View project')}</span>
      </div>
      <div class="card-meta"><h3>${esc(p.title)}</h3><span>${esc([p.client, p.year].filter(Boolean).join(' · '))}</span></div>
    </a>`;

  const words = (el, text) => {
    el.setAttribute('aria-label', text);
    el.innerHTML = String(text).split(' ').map((w, i) => `<span class="rise" aria-hidden="true" style="--d:${i * 70}ms">${esc(w)}</span>`).join(' ');
  };
  const skills = (s) => {
    const el = document.getElementById('skills');
    if (!el) return;
    document.getElementById('skills-title').textContent = s.skillsTitle || '';
    el.innerHTML = (s.skills || []).map((k) => `<li>${esc(k.title)}</li>`).join('');
  };

  sitePromise.then((site) => {
    skills(site);
    if (site.nav) {
      const nav = header.querySelector('.nav');
      nav.innerHTML = site.nav.map((n) => `<a class="nav-link" href="${esc(n.text)}"${n.text === location.pathname ? ' aria-current="page"' : ''}>${esc(n.title)}</a>`).join('');
      nav.onclick = () => setMenu(false);
    }
    document.querySelectorAll('.brand-name').forEach((n) => (n.textContent = site.name || 'Hazel'));
    const fl = document.getElementById('footer-links');
    if (fl) {
      const items = [];
      if (site.email) items.push(`<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`);
      [['instagram', 'Instagram'], ['behance', 'Behance'], ['linkedin', 'LinkedIn']].forEach(([k, label]) => {
        if (site[k]) items.push(`<a href="${esc(site[k])}" target="_blank" rel="noopener">${label}</a>`);
      });
      fl.innerHTML = items.join('');
    }
  });

  // text that comes from the admin starts hidden (.pending) so it never flashes the default wording
  const reveal = () => document.querySelectorAll('.pending').forEach((e) => e.classList.remove('pending'));
  setTimeout(reveal, 2500);
  sitePromise.then(() => {}, () => {}).finally(() => setTimeout(reveal, 3000));

  window.HZ = { words, esc, site: sitePromise, observe, cardHTML, reveal };
  observe();
})();
