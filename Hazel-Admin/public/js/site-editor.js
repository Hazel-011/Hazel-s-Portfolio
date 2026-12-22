// Site content editor: every text, link, list and image on the public site, edited in one place.
(() => {
  const { $, esc, api, toast, uploadImage } = window.HZA;

  // ---------- tiny DOM helper ----------
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    let value;
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'value') value = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => c != null && c !== false && el.append(c.nodeType ? c : document.createTextNode(c)));
    if (value !== undefined) el.value = value;
    return el;
  };

  // ---------- rich text editor (bold, italic, links, lists) ----------
  const toHtml = (s) => (/<[a-z]/i.test(s || '') ? s : String(s || '').split(/\n{2,}/).filter((x) => x.trim()).map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join(''));
  function rich() {
    const box = h('div', { class: 'rte' });
    const area = h('div', { class: 'rte-area', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Text' });
    const changed = () => box.dispatchEvent(new CustomEvent('rte-change'));
    const run = (cmd, val) => { area.focus(); document.execCommand(cmd, false, val); changed(); };
    const btn = (label, title, fn) => h('button', { type: 'button', class: 'mini', title, 'aria-label': title, text: label, onmousedown: (e) => e.preventDefault(), onclick: fn });
    const bar = h('div', { class: 'rte-bar' },
      btn('B', 'Bold', () => run('bold')), btn('I', 'Italic', () => run('italic')),
      btn('• List', 'Bulleted list', () => run('insertUnorderedList')), btn('1. List', 'Numbered list', () => run('insertOrderedList')),
      btn('Link', 'Add a link', () => {
        const sel = window.getSelection(); const saved = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
        const url = prompt('Link address (for example https://example.com or /contact)');
        if (!url) return;
        if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url.trim())) return toast('Links must start with https://, mailto:, tel: or /', true);
        area.focus(); if (saved) { sel.removeAllRanges(); sel.addRange(saved); }
        run('createLink', url.trim());
      }),
      btn('Unlink', 'Remove link', () => run('unlink')));
    area.addEventListener('focus', () => { try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {} });
    area.addEventListener('input', changed);
    area.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
    box.append(bar, area);
    return {
      el: box,
      setHtml: (html) => { area.innerHTML = toHtml(html); },
      getHtml: () => (area.textContent.trim() || area.querySelector('a,li') ? area.innerHTML : '')
    };
  }
  window.HZA.rich = rich;

  // ---------- state ----------
  let S = null;                 // the site content being edited
  let dirty = false;
  let tab = 'navigation';
  let aboutEd = null;
  const pending = {};           // image fields with a newly chosen file, uploaded on save
  const previews = {};          // preview URLs for those files
  let dragFrom = null;

  const markDirty = () => { dirty = true; $('#save-state').textContent = 'Unsaved changes'; $('#discard').hidden = false; };
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- field builders ----------
  const field = (label, input, hint) => h('div', { class: 'field' }, label ? h('label', { text: label }) : null, input, hint ? h('span', { class: 'muted small-note', text: hint }) : null);
  const fText = (obj, key, label, o = {}) => {
    const el = o.area ? h('textarea', { rows: o.rows || 3, maxlength: o.max, placeholder: o.ph }) : h('input', { type: 'text', maxlength: o.max, placeholder: o.ph, list: o.list });
    el.value = obj[key] ?? '';
    el.addEventListener('input', () => { obj[key] = el.value; markDirty(); });
    return field(label, el, o.hint);
  };
  const fCheck = (obj, key, label) => {
    const el = h('input', { type: 'checkbox' }); el.checked = obj[key] !== false;
    el.addEventListener('change', () => { obj[key] = el.checked; markDirty(); });
    return h('label', { class: 'switch' }, el, h('span'), ' ' + label);
  };
  const fSelect = (obj, key, label, options) => {
    const el = h('select', {}, options.map(([v, t]) => h('option', { value: v, text: t })));
    el.value = obj[key] || ''; el.addEventListener('change', () => { obj[key] = el.value; markDirty(); });
    return field(label, el);
  };
  const fRich = (label, hint) => {
    const ed = rich(); ed.setHtml(S.about);
    ed.el.addEventListener('rte-change', markDirty);
    aboutEd = ed;
    return field(label, ed.el, hint);
  };

  function fImage(key, label, hint) {
    const prev = h('div', { class: 'photo-preview' });
    const rm = h('button', { type: 'button', class: 'btn ghost small', text: 'Remove' });
    const inp = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', id: 'img-' + key });
    const draw = () => {
      const src = previews[key] || (S[key] && (S[key].thumb || S[key].src));
      prev.innerHTML = src ? `<img src="${esc(src)}" alt="">` : '<span>No image</span>';
      rm.hidden = !src;
    };
    inp.addEventListener('change', () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      if (!f.type.startsWith('image/')) return toast('Please choose an image file', true);
      if (previews[key]) URL.revokeObjectURL(previews[key]);
      pending[key] = f; previews[key] = URL.createObjectURL(f); draw(); markDirty();
    });
    rm.addEventListener('click', () => {
      if (previews[key]) URL.revokeObjectURL(previews[key]);
      delete previews[key]; delete pending[key]; S[key] = null; draw(); markDirty();
    });
    draw();
    return field(label, h('div', { class: 'cover-pick' }, prev, h('div', {},
      h('label', { class: 'btn ghost small', for: 'img-' + key, text: 'Choose image' }), inp, ' ', rm,
      hint ? h('p', { class: 'muted small-note', text: hint }) : null)));
  }

  // a list you can add to, delete from, drag to reorder (or use the arrows)
  function fList(owner, key, cfg) {
    const ul = h('ul', { class: 'rows' });
    const add = h('button', { type: 'button', class: 'btn ghost small', text: cfg.add });
    const render = () => {
      const arr = owner[key];
      ul.replaceChildren(...arr.map((item, i) => {
        const li = h('li', { class: 'row-item' });
        const grip = h('span', { class: 'grip', title: 'Drag to reorder', 'aria-hidden': 'true', draggable: 'true', text: '⋮⋮' });
        grip.addEventListener('dragstart', (e) => { dragFrom = { owner, key, i }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); try { e.dataTransfer.setDragImage(li, 12, 12); } catch (err) {} li.classList.add('dragging'); });
        grip.addEventListener('dragend', () => { dragFrom = null; ul.querySelectorAll('.dragging,.over').forEach((x) => x.classList.remove('dragging', 'over')); });
        li.addEventListener('dragover', (e) => { if (dragFrom && dragFrom.owner === owner && dragFrom.key === key) { e.preventDefault(); li.classList.add('over'); } });
        li.addEventListener('dragleave', () => li.classList.remove('over'));
        li.addEventListener('drop', (e) => {
          if (!dragFrom || dragFrom.owner !== owner || dragFrom.key !== key) return;
          e.preventDefault();
          const [m] = arr.splice(dragFrom.i, 1); arr.splice(i, 0, m); dragFrom = null; markDirty(); render();
        });
        const move = (d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; markDirty(); render(); };
        li.append(grip, h('div', { class: 'row-fields' }, cfg.row(item)),
          h('div', { class: 'row-btns' },
            h('button', { type: 'button', class: 'mini', text: '↑', 'aria-label': 'Move up', disabled: i === 0, onclick: () => move(-1) }),
            h('button', { type: 'button', class: 'mini', text: '↓', 'aria-label': 'Move down', disabled: i === arr.length - 1, onclick: () => move(1) }),
            h('button', { type: 'button', class: 'mini danger', text: 'Delete', onclick: () => { arr.splice(i, 1); markDirty(); render(); } })));
        return li;
      }));
      if (!arr.length) ul.append(h('li', { class: 'muted empty-row', text: cfg.empty || 'Nothing here yet.' }));
      add.hidden = arr.length >= (cfg.max || 99);
    };
    add.addEventListener('click', () => {
      owner[key].push(cfg.blank()); markDirty(); render();
      const last = ul.querySelector('.row-item:last-child input, .row-item:last-child textarea'); if (last) last.focus();
    });
    render();
    return h('div', { class: 'list-ed' }, ul, add);
  }

  // ---------- the sections ----------
  const LINKS = h('datalist', { id: 'link-options' }, ['/', '/work', '/about', '/contact', '/#services', '/#skills'].map((v) => h('option', { value: v })));
  const linkHint = 'A page such as /about, a section such as /#services, or a full address such as https://…';
  const ACCENT_OPTS = [['', 'Automatic'], ['ember', 'Ember (orange)'], ['azure', 'Azure (blue)'], ['violet', 'Violet'], ['rose', 'Rose (pink)'], ['lime', 'Lime'], ['sun', 'Sun (yellow)']];
  const ICON_OPTS = [['', 'Automatic'], ['brand', 'Packaging box'], ['social', 'Social post'], ['flyer', 'Megaphone'], ['layers', 'Layers'], ['type', 'Type'], ['sparkle', 'Sparkle']];

  const SECTIONS = [
    ['navigation', 'Navigation', () => [
      h('h2', { text: 'Site name & navigation' }),
      fText(S, 'name', 'Your name (shown next to the logo in the header and footer)', { max: 60 }),
      field('Menu links', fList(S, 'nav', {
        add: '+ Add link', max: 8, blank: () => ({ label: '', href: '/' }),
        row: (it) => [fText(it, 'label', 'Label', { max: 40, ph: 'e.g. Projects' }), fText(it, 'href', 'Links to', { max: 300, list: 'link-options', ph: '/work' })]
      }), 'These appear in the header and in the mobile menu, in this order. ' + linkHint)
    ]],
    ['home', 'Home page', () => [
      h('h2', { text: 'Top of the home page' }),
      fText(S, 'tagline', 'Small line above the headline', { max: 120 }),
      fText(S, 'heroTitle', 'Headline', { area: true, rows: 3, max: 160, hint: 'Press Enter for a new line.' }),
      fText(S, 'heroAccent', 'Part of the headline to colour', { max: 80, hint: 'Copy it exactly as it appears in the headline. Leave empty for none.' }),
      fText(S, 'intro', 'Intro under the headline', { area: true, rows: 4, max: 600 }),
      field('Buttons', fList(S, 'heroButtons', {
        add: '+ Add button', max: 3, blank: () => ({ label: '', href: '/' }),
        row: (it) => [fText(it, 'label', 'Label', { max: 40 }), fText(it, 'href', 'Links to', { max: 300, list: 'link-options' })]
      }), 'The first button is the filled one.'),
      fImage('heroImage', 'Hero image', 'A portrait works best. It is shown on the right of the headline. Remove it to show your logo instead.'),
      h('h2', { text: 'Highlight card' }),
      fCheck(S, 'heroCardShow', 'Show the coloured card on the hero'),
      fText(S, 'heroCardTitle', 'Card title', { max: 60 }),
      fText(S, 'heroCardText', 'Card text', { max: 140 }),
      fText(S, 'heroCardHref', 'Card links to', { max: 300, list: 'link-options' })
    ]],
    ['services', 'Services', () => [
      h('h2', { text: 'Services section (home page)' }),
      fText(S, 'servicesTitle', 'Section title', { max: 60 }),
      fText(S, 'servicesIntro', 'Line beside the title', { area: true, rows: 2, max: 240 }),
      field('Services', fList(S, 'serviceItems', {
        add: '+ Add service', max: 12, empty: 'No services yet. The section is hidden until you add one.',
        blank: () => ({ title: '', description: '', accent: '', icon: '' }),
        row: (it) => [
          fText(it, 'title', 'Title', { max: 80 }),
          fText(it, 'description', 'Description', { area: true, rows: 3, max: 400 }),
          h('div', { class: 'row2' }, fSelect(it, 'accent', 'Colour', ACCENT_OPTS), fSelect(it, 'icon', 'Icon', ICON_OPTS))
        ]
      }), 'Numbered in this order and joined by the dotted path on the site.')
    ]],
    ['skills', 'Skills', () => [
      h('h2', { text: 'Skills (shown on Home and About)' }),
      h('p', { class: 'muted', text: 'This is the one list used on both pages, so edit it here only.' }),
      fText(S, 'skillsTitle', 'Section title', { max: 60 }),
      fText(S, 'skillsIntro', 'Line beside the title', { area: true, rows: 2, max: 240 }),
      field('Skills', fList(S, 'skillItems', {
        add: '+ Add skill', max: 40, empty: 'No skills yet. The section is hidden until you add one.',
        blank: () => ({ name: '' }), row: (it) => [fText(it, 'name', 'Skill', { max: 60 })]
      }))
    ]],
    ['about', 'About page', () => [
      h('h2', { text: 'About page' }),
      fText(S, 'aboutHeading', 'Page heading', { max: 120 }),
      fText(S, 'aboutAccent', 'Part of the heading to colour', { max: 80, hint: 'Copy it exactly as it appears in the heading.' }),
      fImage('photo', 'About photo', 'Optional. When empty, your hero image is used.'),
      fRich('Your story', 'The first paragraph is shown large, as an introduction. Pasted text keeps no formatting.'),
      fText(S, 'aboutQuote', 'Pull quote', { area: true, rows: 2, max: 300 }),
      h('h2', { text: 'Closing banner' }),
      fText(S, 'aboutCtaTitle', 'Banner heading', { max: 100 }),
      fText(S, 'aboutCtaLabel', 'Button label', { max: 40 }),
      fText(S, 'aboutCtaHref', 'Button links to', { max: 300, list: 'link-options' })
    ]],
    ['projects', 'Projects page', () => [
      h('h2', { text: 'Projects page' }),
      h('p', { class: 'muted', text: 'Project titles, descriptions, images and categories are edited in the Projects tab.' }),
      fText(S, 'workTitle', 'Page title', { max: 60 }),
      fText(S, 'workIntro', 'Line under the title', { area: true, rows: 2, max: 300 })
    ]],
    ['contact', 'Contact', () => [
      h('h2', { text: 'Contact page' }),
      fText(S, 'contactTitle', 'Page title (Enter for a new line)', { area: true, rows: 2, max: 80 }),
      fText(S, 'contactIntro', 'Line under the title', { area: true, rows: 2, max: 400 }),
      h('div', { class: 'row2' }, fText(S, 'email', 'Email', { max: 120 }), fText(S, 'phone', 'Phone (optional)', { max: 40 })),
      fText(S, 'location', 'Location (optional)', { max: 80 }),
      field('Social links', fList(S, 'socials', {
        add: '+ Add link', max: 10, blank: () => ({ label: '', url: '' }),
        row: (it) => [fText(it, 'label', 'Name', { max: 40, ph: 'Instagram' }), fText(it, 'url', 'Address', { max: 300, ph: 'https://instagram.com/…' })]
      }), 'Shown on the Contact page and in the footer.')
    ]],
    ['footer', 'Footer', () => [
      h('h2', { text: 'Footer' }),
      fText(S, 'footerText', 'Footer text', { max: 160, ph: '© 2026 Hazel', hint: 'Leave empty to show © and the current year with your name.' }),
      h('p', { class: 'muted', text: 'Footer links come from your email and social links on the Contact tab.' })
    ]]
  ];

  // ---------- build / save ----------
  const tabsEl = $('#site-tabs'), panelsEl = $('#site-panels');
  function build() {
    tabsEl.replaceChildren(...SECTIONS.map(([id, label]) => h('button', {
      type: 'button', role: 'tab', 'data-sub': id, 'aria-selected': String(id === tab), text: label,
      onclick: () => { tab = id; show(); }
    })));
    panelsEl.replaceChildren(LINKS, ...SECTIONS.map(([id, , make]) => h('div', { class: 'sub-panel', 'data-sub': id, role: 'tabpanel' }, make())));
    show();
  }
  function show() {
    tabsEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sub === tab)));
    panelsEl.querySelectorAll('.sub-panel').forEach((p) => (p.hidden = p.dataset.sub !== tab));
  }
  const clearPending = () => { Object.values(previews).forEach((u) => URL.revokeObjectURL(u)); Object.keys(previews).forEach((k) => delete previews[k]); Object.keys(pending).forEach((k) => delete pending[k]); };

  async function load() {
    S = await api('/api/admin/site');
    clearPending(); dirty = false; $('#save-state').textContent = ''; $('#discard').hidden = true;
    build();
  }
  window.HZA.loadSite = load;

  $('#discard').addEventListener('click', () => { if (confirm('Throw away your unsaved changes?')) load().catch((e) => toast(e.message, true)); });

  $('#site-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#site-save'); btn.disabled = true;
    try {
      for (const key of Object.keys(pending)) {
        btn.textContent = 'Uploading image…';
        S[key] = await uploadImage(pending[key]);
      }
      btn.textContent = 'Saving…';
      S.about = aboutEd ? aboutEd.getHtml() : S.about;
      const saved = await api('/api/admin/site', { method: 'PUT', body: JSON.stringify(S) });
      S = saved; clearPending(); dirty = false; $('#save-state').textContent = ''; $('#discard').hidden = true;
      build();
      toast('Saved. Your site is updated.');
    } catch (err) { toast(err.message, true); }
    finally { btn.disabled = false; btn.textContent = 'Save changes'; }
  });
})();
