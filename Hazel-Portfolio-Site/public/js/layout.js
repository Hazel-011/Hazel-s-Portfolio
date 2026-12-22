// Shared layout: header, footer, theme toggle, hamburger menu, and the pieces used on more than one page
// (word-by-word text reveal, rich text, the Services flow and the Skills list).
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FALLBACK_NAV = [{ label: 'Home', href: '/' }, { label: 'Projects', href: '/work' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }];
  const sitePromise = fetch('/api/site').then((r) => { if (!r.ok) throw new Error(); return r.json(); }).catch(() => ({ name: 'Hazel', email: '', nav: FALLBACK_NAV, socials: [] }));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // only links that are safe to follow
  const href = (v) => {
    const s = String(v || '').trim();
    return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s) ? s : '#';
  };
  const external = (h) => /^https?:\/\//i.test(h) && !h.startsWith(location.origin);
  const linkAttrs = (h) => `href="${esc(h)}"${external(h) ? ' target="_blank" rel="noopener"' : ''}`;

  const icon = {
    sun: '<svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
    moon: '<svg class="moon" viewBox="0 0 24 24"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>'
  };

  // ---------- header ----------
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="wrap">
      <a class="brand" href="/" aria-label="Hazel, home"><span class="logo-mark" role="img" aria-label="Hazel logo"></span><span class="brand-name">Hazel</span></a>
      <nav class="nav" id="site-nav" aria-label="Main"></nav>
      <div class="header-actions">
        <button class="icon-btn theme-toggle" type="button" aria-label="Toggle dark and light mode" title="Toggle theme">${icon.sun}${icon.moon}</button>
        <button class="icon-btn menu-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span></span></button>
      </div>
    </div>`;
  document.body.prepend(header);

  const here = location.pathname.replace(/\/+$/, '') || '/';
  const isHere = (h) => {
    try {
      const u = new URL(h, location.origin);
      if (u.origin !== location.origin || u.hash) return false;
      const p = u.pathname.replace(/\/+$/, '') || '/';
      return p === '/' ? here === '/' : here === p || here.startsWith(p + '/');
    } catch (e) { return false; }
  };
  const navEl = header.querySelector('.nav');
  const renderNav = (list) => {
    navEl.innerHTML = (list && list.length ? list : FALLBACK_NAV)
      .map((l) => { const h = href(l.href); return `<a class="nav-link" ${linkAttrs(h)}${isHere(h) ? ' aria-current="page"' : ''}>${esc(l.label)}</a>`; }).join('');
    navEl.querySelectorAll('.nav-link').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  };

  // ---------- footer ----------
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="wrap">
      <a class="footer-brand" href="/"><span class="logo-mark" aria-hidden="true"></span><span class="brand-name">Hazel</span></a>
      <div class="palette" aria-hidden="true"><i style="background:var(--ember)"></i><i style="background:var(--azure)"></i><i style="background:var(--lime)"></i><i style="background:var(--violet)"></i><i style="background:var(--rose)"></i><i style="background:var(--sun)"></i></div>
      <div class="footer-links" id="footer-links"></div>
      <span id="footer-text">&copy; ${new Date().getFullYear()} <span class="brand-name">Hazel</span></span>
    </div>`;
  document.body.append(footer);

  // ---------- theme ----------
  const root = document.documentElement;
  const setTheme = (t) => { root.dataset.theme = t; try { localStorage.setItem('hz-theme', t); } catch (e) {} };
  header.querySelector('.theme-toggle').addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let saved = null; try { saved = localStorage.getItem('hz-theme'); } catch (err) {}
    if (!saved) root.dataset.theme = e.matches ? 'dark' : 'light';
  });

  // ---------- hamburger ----------
  const menuBtn = header.querySelector('.menu-btn');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 821px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  renderNav(FALLBACK_NAV);

  // header border on scroll
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  // ---------- reveal on scroll (.reveal, .rise and .split all switch on with .in) ----------
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' })
    : null;
  const SEL = '.reveal:not(.in), .rise:not(.in), .split:not(.in)';
  const observe = (scope = document) => scope.querySelectorAll(SEL).forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

  // ---------- word-by-word text reveal ----------
  // Fills `el` with one span per word (each slides up and fades in, one after another).
  // `accent` is a piece of the text to colour. Returns the number of words.
  function split(el, text, accent) {
    text = String(text ?? '');
    el.textContent = '';
    el.classList.add('split');
    el.setAttribute('aria-label', text.replace(/\s+/g, ' ').trim());
    const a0 = accent && text.includes(accent) ? text.indexOf(accent) : -1, a1 = a0 >= 0 ? a0 + accent.length : -1;
    let n = 0, at = 0;
    text.split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) { el.append(tok.includes('\n') ? document.createElement('br') : ' '); at += tok.length; return; }
      const w = document.createElement('span');
      w.className = 'wi'; w.setAttribute('aria-hidden', 'true'); w.style.setProperty('--i', n++);
      const s = Math.max(a0, at), e = Math.min(a1, at + tok.length);
      if (a0 >= 0 && s < e) {
        w.append(tok.slice(0, s - at));
        const em = document.createElement('em'); em.textContent = tok.slice(s - at, e - at); w.append(em);
        w.append(tok.slice(e - at));
      } else w.textContent = tok;
      el.append(w);
      at += tok.length;
    });
    return n;
  }
  // text that slides up when it scrolls into view
  const splitOnScroll = (el, text, accent) => { const n = split(el, text, accent); observe(el.parentNode || document); return n; };

  // ---------- rich text (only a few formatting tags survive; the server cleans it too) ----------
  const RICH_OK = new Set(['P', 'BR', 'STRONG', 'EM', 'A', 'UL', 'OL', 'LI']);
  function rich(html) {
    const box = document.createElement('div');
    const doc = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html');
    const walk = (from, to) => from.childNodes.forEach((n) => {
      if (n.nodeType === 3) to.append(n.textContent);
      else if (n.nodeType === 1 && RICH_OK.has(n.tagName)) {
        const c = document.createElement(n.tagName);
        if (n.tagName === 'A') {
          const h = href(n.getAttribute('href'));
          if (h === '#' && n.getAttribute('href') !== '#') { walk(n, to); return; }
          c.setAttribute('href', h);
          if (external(h)) { c.target = '_blank'; c.rel = 'noopener'; }
        }
        walk(n, c); to.append(c);
      } else if (n.nodeType === 1 && !['SCRIPT', 'STYLE'].includes(n.tagName)) walk(n, to);
    });
    walk(doc.body, box);
    return box;
  }

  // ---------- Services: capsule cards joined by a dotted, arrowed path ----------
  const SVC_ICONS = {
    brand: '<svg viewBox="0 0 24 24"><path d="M12 2.8l8 4.2v10l-8 4.2-8-4.2V7z"/><path d="M4.4 7.2L12 11.3l7.6-4.1M12 11.3v9.6"/></svg>',
    social: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.2" cy="6.8" r=".6"/></svg>',
    flyer: '<svg viewBox="0 0 24 24"><path d="M3.5 10.2v3.6c0 .6.5 1.1 1.1 1.1H8l7.2 4.2V4.9L8 9.1H4.6c-.6 0-1.1.5-1.1 1.1z"/><path d="M18.6 9.2a4.2 4.2 0 0 1 0 5.6M8 15l1.2 4.6h2.3L10.6 17"/></svg>',
    layers: '<svg viewBox="0 0 24 24"><path d="M12 3.5l9 4.8-9 4.8-9-4.8z"/><path d="M3 12.2l9 4.8 9-4.8M3 16l9 4.8 9-4.8"/></svg>',
    type: '<svg viewBox="0 0 24 24"><path d="M4.5 6.5v-2h15v2M12 4.5v15M9 19.5h6"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3c.6 4.8 3.2 7.4 8 8-4.8.6-7.4 3.2-8 8-.6-4.8-3.2-7.4-8-8 4.8-.6 7.4-3.2 8-8z"/></svg>'
  };
  const ACCENT_CYCLE = ['ember', 'azure', 'violet', 'rose', 'lime', 'sun'];
  const accentOf = (v, i) => (ACCENT_CYCLE.includes(v) ? v : ACCENT_CYCLE[i % ACCENT_CYCLE.length]);

  function renderServices(host, site) {
    const items = site.serviceItems || [];
    host.innerHTML = items.map((it, i) => {
      const side = i % 2 ? 'r' : 'l', acc = accentOf(it.accent, i), n = String(i + 1).padStart(2, '0');
      const card = `
        <article class="svc ${side}" data-accent="${acc}">
          <div class="svc-num reveal" aria-hidden="true"><small>Service</small><b>${n}</b></div>
          <div class="svc-card reveal">
            <span class="svc-ico" aria-hidden="true">${SVC_ICONS[it.icon] || SVC_ICONS[['brand', 'social', 'flyer'][i % 3]]}</span>
            <div><h3>${esc(it.title)}</h3><p>${esc(it.description)}</p></div>
          </div>
        </article>`;
      const link = i < items.length - 1 ? `
        <div class="svc-link ${side} reveal" data-accent="${acc}" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path class="curve" d="${side === 'l' ? 'M25 0 C25 58 75 42 75 100' : 'M75 0 C75 58 25 42 25 100'}"/>
          </svg>
          <i class="node a"></i><i class="node b"></i><i class="tip"></i>
        </div>` : '';
      return card + link;
    }).join('');
    observe(host);
  }

  // ---------- Skills: one list, shown the same way on Home and About ----------
  function renderSkills(host, site) {
    host.innerHTML = (site.skillItems || []).map((s, i) => `
      <li class="sk reveal" data-accent="${ACCENT_CYCLE[i % ACCENT_CYCLE.length]}" style="transition-delay:${Math.min(i, 8) * 60}ms">
        <span class="sk-n">${String(i + 1).padStart(2, '0')}</span><span class="sk-t">${esc(s.name)}</span>
      </li>`).join('');
    observe(host);
  }

  const cardHTML = (p, i = 0) => `
    <a class="card reveal" href="/work/${esc(p.slug)}" data-accent="${esc(p.accent)}" style="transition-delay:${Math.min(i % 2, 1) * 80}ms">
      <div class="card-media">
        <img src="${esc(p.cover)}" alt="${esc(p.title)}${p.client ? ', ' + esc(p.client) : ''}" loading="lazy" decoding="async">
        <span class="card-badge">${esc(p.category || 'View project')}</span>
      </div>
      <div class="card-meta"><h3>${esc(p.title)}</h3><span>${esc([p.client, p.year].filter(Boolean).join(' · '))}</span></div>
    </a>`;

  // ---------- fill in what comes from the admin ----------
  sitePromise.then((site) => {
    document.querySelectorAll('.brand-name').forEach((n) => (n.textContent = site.name || 'Hazel'));
    renderNav(site.nav);
    const fl = document.getElementById('footer-links');
    if (fl) {
      const items = [];
      if (site.email) items.push(`<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`);
      (site.socials || []).forEach((s) => { if (s && s.url) items.push(`<a ${linkAttrs(href(s.url))} target="_blank" rel="noopener">${esc(s.label || s.url)}</a>`); });
      fl.innerHTML = items.join('');
    }
    if (site.footerText) document.getElementById('footer-text').textContent = site.footerText;
  });

  // text from the admin starts hidden (.pending) so it never flashes the default wording
  const reveal = () => document.querySelectorAll('.pending').forEach((e) => e.classList.remove('pending'));
  setTimeout(reveal, 2500);
  sitePromise.then(() => {}, () => {}).finally(() => setTimeout(reveal, 3000));

  window.HZ = { esc, href, linkAttrs, site: sitePromise, observe, cardHTML, reveal, split, splitOnScroll, rich, renderServices, renderSkills, reduceMotion };
  observe();
})();
