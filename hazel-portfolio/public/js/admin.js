// Admin dashboard logic
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ACCENTS = [['ember', '#ff5b2e'], ['azure', '#2f6bff'], ['lime', '#b8f23a'], ['violet', '#8b5cf6'], ['rose', '#ff3d8b'], ['sun', '#ffc21a']];

  let projects = [];
  let editing = null;          // project being edited, or null for new
  let gallery = [];            // [{kind:'old'|'new', src?, file?, url, caption, layout}]
  let coverFile = null;        // File chosen as cover
  let coverFrom = null;        // existing gallery src chosen as cover
  let coverPreviewUrl = null;

  // ---------- helpers ----------
  const toastEl = $('#toast'); let toastT;
  const toast = (msg, err) => {
    toastEl.textContent = msg; toastEl.classList.toggle('err', !!err); toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), err ? 5000 : 2600);
  };
  const api = async (url, opts = {}) => {
    const res = await fetch(url, { credentials: 'same-origin', ...opts, headers: { ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } });
    let data = null; try { data = await res.json(); } catch (e) {}
    if (res.status === 401 && !url.includes('/login')) { showLogin(); throw new Error('Please sign in again'); }
    if (!res.ok) throw new Error((data && data.error) || 'Something went wrong');
    return data;
  };

  // ---------- theme ----------
  $('#theme').addEventListener('click', () => {
    const r = document.documentElement; const t = r.dataset.theme === 'dark' ? 'light' : 'dark';
    r.dataset.theme = t; try { localStorage.setItem('hz-theme', t); } catch (e) {}
  });

  // ---------- auth ----------
  const showLogin = () => { $('#app').hidden = true; $('#login-view').hidden = false; closeDrawer(); setTimeout(() => $('#pw').focus(), 30); };
  const showApp = async (defaultPw) => {
    $('#login-view').hidden = true; $('#app').hidden = false;
    $('#pw-warning').hidden = !defaultPw;
    await Promise.all([loadProjects(), loadSite()]);
  };
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault(); $('#login-error').textContent = '';
    try {
      await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) });
      $('#pw').value = '';
      const me = await api('/api/admin/me'); await showApp(me.defaultPassword);
    } catch (err) { $('#login-error').textContent = err.message; }
  });
  $('#logout').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST' }); showLogin(); });
  (async () => {
    const me = await fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => r.json()).catch(() => ({}));
    me.admin ? showApp(me.defaultPassword) : showLogin();
  })();

  // ---------- tabs ----------
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    $('#panel-projects').hidden = b.dataset.tab !== 'projects';
    $('#panel-site').hidden = b.dataset.tab !== 'site';
  }));

  // ---------- project list ----------
  async function loadProjects() { projects = await api('/api/admin/projects'); renderList(); }

  function renderList() {
    $('#count').textContent = projects.length ? `${projects.filter((p) => p.published).length} published · ${projects.length} total` : 'Nothing here yet. Add your first project.';
    const list = $('#list');
    list.innerHTML = projects.map((p, i) => `
      <li class="proj" draggable="true" data-id="${p.id}">
        <span class="grip" aria-hidden="true" title="Drag to reorder">⋮⋮</span>
        ${p.cover ? `<img class="proj-thumb" src="${esc(p.cover)}" alt="">` : '<div class="proj-thumb"></div>'}
        <div class="proj-info">
          <strong>${esc(p.title)}</strong>
          <span class="sub"><span class="pill ${p.published ? 'live' : 'draft'}">${p.published ? 'Published' : 'Draft'}</span>${p.featured ? '<span class="pill star">Home</span>' : ''}${esc([p.category, p.year].filter(Boolean).join(' · '))} · ${p.images.length} image${p.images.length === 1 ? '' : 's'}</span>
        </div>
        <div class="proj-actions">
          <button class="mini" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
          <button class="mini" data-act="down" ${i === projects.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
          <button class="mini" data-act="edit">Edit</button>
          <button class="mini" data-act="pub">${p.published ? 'Unpublish' : 'Publish'}</button>
          <button class="mini" data-act="feat">${p.featured ? 'Remove from home' : 'Feature'}</button>
          ${p.published ? `<a class="mini" href="/work/${esc(p.slug)}" target="_blank" rel="noopener">View</a>` : ''}
          <button class="mini danger" data-act="del">Delete</button>
        </div>
      </li>`).join('');
  }

  const saveOrder = () => api('/api/admin/reorder', { method: 'POST', body: JSON.stringify({ ids: projects.map((p) => p.id) }) }).then(() => toast('Order saved')).catch((e) => toast(e.message, true));

  $('#list').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const id = btn.closest('.proj').dataset.id; const i = projects.findIndex((p) => p.id === id); const p = projects[i];
    try {
      switch (btn.dataset.act) {
        case 'edit': return openDrawer(p);
        case 'up': case 'down': {
          const j = btn.dataset.act === 'up' ? i - 1 : i + 1;
          [projects[i], projects[j]] = [projects[j], projects[i]]; renderList(); return saveOrder();
        }
        case 'pub': { const u = await api(`/api/admin/projects/${id}`, { method: 'PATCH', body: JSON.stringify({ published: !p.published }) }); projects[i] = u; renderList(); return toast(u.published ? 'Published' : 'Moved to drafts'); }
        case 'feat': { const u = await api(`/api/admin/projects/${id}`, { method: 'PATCH', body: JSON.stringify({ featured: !p.featured }) }); projects[i] = u; renderList(); return toast(u.featured ? 'Shown on home page' : 'Removed from home page'); }
        case 'del':
          if (!confirm(`Delete “${p.title}” and all its images? This can't be undone.`)) return;
          await api(`/api/admin/projects/${id}`, { method: 'DELETE' }); projects.splice(i, 1); renderList(); return toast('Project deleted');
      }
    } catch (err) { toast(err.message, true); }
  });

  // drag and drop reorder (desktop)
  let dragId = null;
  const list = $('#list');
  list.addEventListener('dragstart', (e) => { const li = e.target.closest('.proj'); if (!li) return; dragId = li.dataset.id; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
  list.addEventListener('dragend', () => { dragId = null; list.querySelectorAll('.proj').forEach((l) => l.classList.remove('dragging', 'over')); });
  list.addEventListener('dragover', (e) => { if (!dragId) return; e.preventDefault(); const li = e.target.closest('.proj'); list.querySelectorAll('.proj').forEach((l) => l.classList.toggle('over', l === li && l.dataset.id !== dragId)); });
  list.addEventListener('drop', (e) => {
    if (!dragId) return; e.preventDefault();
    const li = e.target.closest('.proj'); if (!li || li.dataset.id === dragId) return;
    const from = projects.findIndex((p) => p.id === dragId); const to = projects.findIndex((p) => p.id === li.dataset.id);
    const [m] = projects.splice(from, 1); projects.splice(to, 0, m); renderList(); saveOrder();
  });

  // ---------- drawer / editor ----------
  const drawer = $('#drawer'); const form = $('#project-form');
  $('#swatches').innerHTML = ACCENTS.map(([k, c]) => `<label class="swatch" title="${k}"><input type="radio" name="accent" value="${k}"><span style="background:${c}"></span><span class="sr-only">${k}</span></label>`).join('');

  $('#new-project').addEventListener('click', () => openDrawer(null));
  drawer.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDrawer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });

  function openDrawer(p) {
    editing = p; coverFile = null; coverFrom = null; if (coverPreviewUrl) { URL.revokeObjectURL(coverPreviewUrl); coverPreviewUrl = null; }
    gallery = p ? p.images.map((i) => ({ kind: 'old', src: i.src, url: i.thumb || i.src, caption: i.caption || '', layout: i.layout || 'full' })) : [];
    $('#drawer-title').textContent = p ? 'Edit project' : 'New project';
    $('#f-title').value = p ? p.title : ''; $('#f-client').value = p ? p.client : ''; $('#f-year').value = p ? p.year : String(new Date().getFullYear());
    $('#f-category').value = p ? p.category : ''; $('#f-description').value = p ? p.description : '';
    $('#f-published').checked = p ? p.published : true; $('#f-featured').checked = p ? p.featured : false;
    const acc = p ? p.accent : 'ember'; form.querySelectorAll('[name=accent]').forEach((r) => (r.checked = r.value === acc));
    $('#cats').innerHTML = [...new Set(projects.map((x) => x.category).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join('');
    $('#form-error').textContent = ''; $('#progress').hidden = true; $('#save').disabled = false; $('#save').textContent = 'Save project';
    renderCover(); renderGallery();
    drawer.hidden = false; document.body.style.overflow = 'hidden'; setTimeout(() => $('#f-title').focus(), 50);
  }
  function closeDrawer() { drawer.hidden = true; document.body.style.overflow = ''; gallery.forEach((g) => g.kind === 'new' && URL.revokeObjectURL(g.url)); }

  function renderCover() {
    let src = coverPreviewUrl;
    if (!src && coverFrom) { const g = gallery.find((x) => x.src === coverFrom); src = g && g.url; }
    if (!src && editing && editing.cover && !coverFrom) src = editing.cover;
    $('#cover-preview').innerHTML = src ? `<img src="${esc(src)}" alt="Cover preview">` : '<span>Defaults to first image</span>';
  }

  $('#f-cover').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    coverFile = f; coverFrom = null; if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl); coverPreviewUrl = URL.createObjectURL(f); renderCover(); renderGallery(); e.target.value = '';
  });

  function renderGallery() {
    $('#gal').innerHTML = gallery.map((g, i) => {
      const isCover = (g.kind === 'old' && coverFrom === g.src) || (g.kind === 'new' && coverFile === g.file);
      return `<li class="${isCover ? 'is-cover' : ''}" data-i="${i}">
        <img src="${esc(g.url)}" alt="">
        <div class="gal-fields">
          ${g.kind === 'new' ? '<span class="badge-new">New</span>' : ''}
          <input type="text" data-f="caption" value="${esc(g.caption)}" placeholder="Caption (optional)" aria-label="Caption" maxlength="300">
          <select data-f="layout" aria-label="Layout"><option value="full" ${g.layout === 'full' ? 'selected' : ''}>Full width</option><option value="half" ${g.layout === 'half' ? 'selected' : ''}>Half width (pairs with next)</option></select>
        </div>
        <div class="gal-btns">
          <button type="button" data-g="cover" class="cov ${isCover ? 'on' : ''}" title="Use as cover" aria-label="Use as cover">★</button>
          <button type="button" data-g="up" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
          <button type="button" data-g="down" ${i === gallery.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
          <button type="button" data-g="del" class="del" aria-label="Remove image">✕</button>
        </div></li>`;
    }).join('');
  }
  $('#gal').addEventListener('input', (e) => { const li = e.target.closest('li'); if (!li) return; gallery[+li.dataset.i][e.target.dataset.f] = e.target.value; });
  $('#gal').addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return; const i = +b.closest('li').dataset.i; const g = gallery[i];
    switch (b.dataset.g) {
      case 'up': [gallery[i - 1], gallery[i]] = [g, gallery[i - 1]]; break;
      case 'down': [gallery[i + 1], gallery[i]] = [g, gallery[i + 1]]; break;
      case 'del': if (g.kind === 'new') URL.revokeObjectURL(g.url); if (coverFrom === g.src) coverFrom = null; if (coverFile === g.file) { coverFile = null; coverPreviewUrl = null; } gallery.splice(i, 1); break;
      case 'cover':
        if (coverPreviewUrl) { URL.revokeObjectURL(coverPreviewUrl); coverPreviewUrl = null; }
        if (g.kind === 'old') { coverFrom = g.src; coverFile = null; } else { coverFile = g.file; coverFrom = null; coverPreviewUrl = g.url; }
        break;
    }
    renderGallery(); renderCover();
  });

  // adding images
  const dz = $('#dropzone'); const fileInput = $('#f-images');
  const addFiles = (files) => {
    const imgs = [...files].filter((f) => f.type.startsWith('image/'));
    if (imgs.length < files.length) toast('Some files were skipped because they are not images', true);
    imgs.forEach((file) => gallery.push({ kind: 'new', file, url: URL.createObjectURL(file), caption: '', layout: 'full' }));
    renderGallery();
  };
  $('#browse').addEventListener('click', () => fileInput.click());
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

  // save (XHR so we can show upload progress)
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('#f-title').value.trim();
    const err = $('#form-error'); err.textContent = '';
    if (!title) { err.textContent = 'Please add a title.'; $('#f-title').focus(); return; }
    if (!editing && !gallery.length && !coverFile) { err.textContent = 'Add at least one image so the project has something to show.'; return; }

    const fd = new FormData();
    fd.append('title', title); fd.append('client', $('#f-client').value); fd.append('year', $('#f-year').value);
    fd.append('category', $('#f-category').value.trim()); fd.append('description', $('#f-description').value);
    fd.append('accent', (form.querySelector('[name=accent]:checked') || {}).value || 'ember');
    fd.append('published', $('#f-published').checked); fd.append('featured', $('#f-featured').checked);
    if (coverFile) fd.append('cover', coverFile);
    if (coverFrom) fd.append('coverFrom', coverFrom);

    const olds = gallery.filter((g) => g.kind === 'old'); const news = gallery.filter((g) => g.kind === 'new');
    if (editing) fd.append('gallery', JSON.stringify(olds.map((g) => ({ src: g.src, caption: g.caption, layout: g.layout }))));
    news.forEach((g) => { fd.append('images', g.file); fd.append('newCaptions', g.caption); fd.append('newLayouts', g.layout); });
    // final display order across old + new images
    let n = 0; fd.append('order', JSON.stringify(gallery.map((g) => (g.kind === 'old' ? g.src : `new:${n++}`))));

    const bar = $('#progress'); const fill = bar.firstElementChild; bar.hidden = false; fill.style.width = '0%';
    $('#save').disabled = true; $('#save').textContent = 'Uploading…';
    const xhr = new XMLHttpRequest();
    xhr.open(editing ? 'PUT' : 'POST', editing ? `/api/admin/projects/${editing.id}` : '/api/admin/projects');
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) { const pct = Math.round((ev.loaded / ev.total) * 100); fill.style.width = pct + '%'; if (pct >= 100) $('#save').textContent = 'Optimising images…'; } };
    xhr.onload = async () => {
      let data = {}; try { data = JSON.parse(xhr.responseText); } catch (x) {}
      if (xhr.status === 401) { showLogin(); return; }
      if (xhr.status >= 200 && xhr.status < 300) { closeDrawer(); await loadProjects(); toast(editing ? 'Project updated' : 'Project created'); }
      else { err.textContent = data.error || 'Upload failed. Please try again.'; $('#save').disabled = false; $('#save').textContent = 'Save project'; bar.hidden = true; }
    };
    xhr.onerror = () => { err.textContent = 'Network error. Check your connection and try again.'; $('#save').disabled = false; $('#save').textContent = 'Save project'; bar.hidden = true; };
    xhr.send(fd);
  });

  // ---------- site content ----------
  const siteForm = $('#site-form');
  async function loadSite() {
    const s = await api('/api/admin/site');
    ['name', 'tagline', 'intro', 'about', 'email', 'instagram', 'behance', 'linkedin'].forEach((k) => (siteForm.elements[k].value = s[k] || ''));
    siteForm.elements.services.value = (s.services || []).join('\n');
  }
  siteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(siteForm)); body.services = body.services.split('\n');
    try { await api('/api/admin/site', { method: 'PUT', body: JSON.stringify(body) }); toast('Site content saved'); } catch (err) { toast(err.message, true); }
  });
})();
