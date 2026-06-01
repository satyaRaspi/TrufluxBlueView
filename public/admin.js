const app = document.getElementById('app');
const STORAGE_KEY = 'blueview_admin_token';
let state = { token: localStorage.getItem(STORAGE_KEY) || '', tab: 'main', data: null, publicSettings: null, selectedMainProjectId: '', selectedSubProjectId: '' };

const esc = (s='') => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const fmt = iso => iso ? new Date(iso).toLocaleString() : '-';
const appLogoHtml = (settings = {}, sizeClass = '') => settings.logoDataUrl ? `<img class="app-logo ${sizeClass}" src="${settings.logoDataUrl}" alt="${esc(settings.productName || 'Truflux BlueView')} logo" />` : `<div class="logo ${sizeClass}">BV</div>`;
const daysLeft = iso => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / (1000*60*60*24)));

const api = async (path, options = {}) => {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
};

function notify(message, type='success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(()=>el.remove(), 2600);
}

async function loadPublicSettings() {
  try {
    const res = await fetch('/api/settings');
    const data = await res.json();
    state.publicSettings = data.settings || null;
  } catch (_) {}
}

function renderLogin() {
  const s = state.publicSettings || {};
  app.innerHTML = `
    <main class="login-page">
      <section class="login-card">
        ${appLogoHtml(s)}
        <h1>${esc(s.productName || 'Truflux BlueView')}</h1>
        <p>Admin console for main projects, sub-projects, image sequences, and 48-hour mobile access links.</p>
        <form id="loginForm">
          <div class="field"><label>Username</label><input name="username" value="admin" required /></div>
          <div class="field"><label>Password</label><input name="password" type="password" value="admin123" required /></div>
          <button class="btn" type="submit">Login</button>
        </form>
        <div class="version">${esc(s.footerText || 'Truflux BlueView 1.0.2')}</div>
      </section>
    </main>`;
  document.getElementById('loginForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const payload = Object.fromEntries(new FormData(e.target));
      const data = await api('/api/login', { method: 'POST', body: JSON.stringify(payload) });
      state.token = data.token;
      localStorage.setItem(STORAGE_KEY, state.token);
      await loadDashboard();
    } catch (err) { notify(err.message, 'error'); }
  };
}

async function loadDashboard() {
  try {
    state.data = await api('/api/admin/bootstrap');
    renderDashboard();
  } catch (err) {
    localStorage.removeItem(STORAGE_KEY);
    state.token = '';
    renderLogin();
  }
}

function renderDashboard() {
  if (!state.data) return renderLogin();
  app.innerHTML = `
    <main class="admin-shell">
      <aside class="sidebar">
        <div class="brand">${appLogoHtml(state.data.settings, 'small')}<div><strong>${esc(state.data.settings.productName || 'Truflux BlueView')}</strong><span>1.0.2</span></div></div>
        <nav>
          ${navBtn('main','Main Projects')}
          ${navBtn('sub','Sub-Projects')}
          ${navBtn('images','Images & Sequence')}
          ${navBtn('links','48-hour Links')}
          ${navBtn('logs','Access Logs')}
          ${navBtn('settings','Settings')}
        </nav>
        <button class="btn light full" id="logoutBtn">Logout</button>
      </aside>
      <section class="admin-content">
        <header class="topbar">
          <div><h1>${pageTitle()}</h1><p>${pageSubTitle()}</p></div>
          <span class="pill">Blue theme</span>
        </header>
        <div id="content"></div>
      </section>
    </main>`;
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { state.tab = b.dataset.tab; renderDashboard(); });
  document.getElementById('logoutBtn').onclick = () => { localStorage.removeItem(STORAGE_KEY); state.token=''; state.data=null; renderLogin(); };
  if (state.tab === 'main') renderMainProjects();
  if (state.tab === 'sub') renderSubProjects();
  if (state.tab === 'images') renderImages();
  if (state.tab === 'links') renderLinks();
  if (state.tab === 'logs') renderLogs();
  if (state.tab === 'settings') renderSettings();
}

function navBtn(tab,label){ return `<button class="nav ${state.tab===tab?'active':''}" data-tab="${tab}">${label}</button>`; }
function pageTitle(){ return ({main:'Main Projects', sub:'Sub-Projects / Screens', images:'Image Upload & Sequence', links:'Custom 48-hour URLs', logs:'Access Logs', settings:'Settings'})[state.tab]; }
function pageSubTitle(){ return ({main:'Create the top-level project such as Raksha-Secure-gig-ID.', sub:'Create screen/workflow groups under a main project.', images:'Upload images only under sub-projects and control their sequence.', links:'Generate secure mobile links for one or more main projects.', logs:'See recent link access activity.', settings:'Product display configuration.'})[state.tab]; }

function renderMainProjects() {
  const c = document.getElementById('content');
  c.innerHTML = `
    <div class="grid two">
      <div class="card">
        <div class="section-title"><h2>Create Main Project</h2><span class="pill">Level 1</span></div>
        <form id="mainProjectForm">
          <div class="field"><label>Main Project Name</label><input name="name" required placeholder="Example: Raksha-Secure-gig-ID" /></div>
          <div class="field"><label>Main Project Code</label><input name="code" required placeholder="Example: RAKSHA-SECURE-GIG-ID" /></div>
          <div class="field"><label>Description</label><textarea name="description" placeholder="Optional short description"></textarea></div>
          <div class="field"><label>Status</label><select name="status"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <button class="btn" type="submit">Create Main Project</button>
        </form>
      </div>
      <div class="card">
        <div class="section-title"><h2>Provisioned Main Projects</h2><span class="pill">${state.data.mainProjects.length}</span></div>
        ${state.data.mainProjects.length ? state.data.mainProjects.map(mainProjectRow).join('') : '<div class="empty">No main projects yet.</div>'}
      </div>
    </div>`;
  document.getElementById('mainProjectForm').onsubmit = async e => {
    e.preventDefault();
    try { await api('/api/admin/main-projects', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); notify('Main project created.'); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  };
  document.querySelectorAll('[data-toggle-main]').forEach(b => b.onclick = async () => {
    const p = state.data.mainProjects.find(x => x.id === b.dataset.toggleMain);
    try { await api(`/api/admin/main-projects/${p.id}`, { method:'PUT', body: JSON.stringify({ status: p.status === 'active' ? 'inactive' : 'active' }) }); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
  document.querySelectorAll('[data-delete-main]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this main project, all its sub-projects, and all images?')) return;
    try { await api(`/api/admin/main-projects/${b.dataset.deleteMain}`, { method:'DELETE' }); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
}

function mainProjectRow(p) {
  const subCount = p.subProjects ? p.subProjects.length : 0;
  const imageCount = (p.subProjects || []).reduce((n, s) => n + (s.images ? s.images.length : 0), 0);
  return `<div class="project-row">
    <div><strong>${esc(p.name)}</strong><div class="small muted">${esc(p.description || 'No description')}</div></div>
    <div><span class="pill">${esc(p.code)}</span></div>
    <div><span class="${p.status==='active'?'ok':'danger'} small">${p.status}</span><div class="small muted">${subCount} sub-project(s), ${imageCount} image(s)</div></div>
    <div class="actions"><button class="btn light" data-toggle-main="${p.id}">${p.status==='active'?'Deactivate':'Activate'}</button><button class="btn danger" data-delete-main="${p.id}">Delete</button></div>
  </div>`;
}

function renderSubProjects() {
  const c = document.getElementById('content');
  const mains = state.data.mainProjects;
  c.innerHTML = `
    <div class="grid two">
      <div class="card">
        <div class="section-title"><h2>Create Sub-Project / Screen Group</h2><span class="pill">Level 2</span></div>
        ${mains.length ? `<form id="subProjectForm">
          <div class="field"><label>Main Project</label><select name="mainProjectId">${mains.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
          <div class="field"><label>Sub-Project Name</label><input name="name" required placeholder="Example: Raksha-Login-Screen" /></div>
          <div class="field"><label>Sub-Project Code</label><input name="code" required placeholder="Example: RAKSHA-LOGIN" /></div>
          <div class="field"><label>Description</label><textarea name="description" placeholder="Example: Login and OTP screens"></textarea></div>
          <div class="field"><label>Display Sequence</label><input type="number" name="sequence" placeholder="1" /></div>
          <div class="field"><label>Status</label><select name="status"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <button class="btn" type="submit">Create Sub-Project</button>
        </form>` : '<div class="empty">Create a main project first.</div>'}
      </div>
      <div class="card">
        <div class="section-title"><h2>Configured Sub-Projects</h2><span class="pill">${state.data.subProjects.length}</span></div>
        ${state.data.subProjects.length ? state.data.subProjects.sort((a,b)=>Number(a.sequence)-Number(b.sequence)).map(subProjectRow).join('') : '<div class="empty">No sub-projects yet.</div>'}
      </div>
    </div>`;
  const form = document.getElementById('subProjectForm');
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    try { await api('/api/admin/sub-projects', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); notify('Sub-project created.'); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  };
  document.querySelectorAll('[data-save-sub]').forEach(b => b.onclick = async () => {
    const id = b.dataset.saveSub;
    const sequence = document.querySelector(`[data-sub-seq="${id}"]`).value;
    try { await api(`/api/admin/sub-projects/${id}`, { method:'PUT', body: JSON.stringify({ sequence }) }); notify('Sub-project sequence saved.'); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
  document.querySelectorAll('[data-toggle-sub]').forEach(b => b.onclick = async () => {
    const p = state.data.subProjects.find(x => x.id === b.dataset.toggleSub);
    try { await api(`/api/admin/sub-projects/${p.id}`, { method:'PUT', body: JSON.stringify({ status: p.status === 'active' ? 'inactive' : 'active' }) }); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
  document.querySelectorAll('[data-delete-sub]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this sub-project and all images under it?')) return;
    try { await api(`/api/admin/sub-projects/${b.dataset.deleteSub}`, { method:'DELETE' }); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
}

function subProjectRow(sp) {
  return `<div class="project-row">
    <div><strong>${esc(sp.name)}</strong><div class="small muted">Main: ${esc(sp.mainProject ? sp.mainProject.name : 'Missing main project')}</div><div class="small muted">${esc(sp.description || 'No description')}</div></div>
    <div><span class="pill">${esc(sp.code)}</span></div>
    <div><label class="small muted">Sequence</label><input data-sub-seq="${sp.id}" type="number" value="${Number(sp.sequence || 1)}" style="width:80px;border:1px solid #c9dfff;border-radius:10px;padding:8px" /></div>
    <div><span class="${sp.status==='active'?'ok':'danger'} small">${sp.status}</span><div class="small muted">${sp.images.length} image(s)</div></div>
    <div class="actions"><button class="btn light" data-save-sub="${sp.id}">Save</button><button class="btn light" data-toggle-sub="${sp.id}">${sp.status==='active'?'Deactivate':'Activate'}</button><button class="btn danger" data-delete-sub="${sp.id}">Delete</button></div>
  </div>`;
}

function renderImages() {
  const c = document.getElementById('content');
  const subs = state.data.subProjects;
  const selected = subs.find(p => p.id === state.selectedSubProjectId) || subs[0];
  if (selected) state.selectedSubProjectId = selected.id;
  c.innerHTML = `
    <div class="grid two">
      <div class="card">
        <div class="section-title"><h2>Upload Image</h2><span class="pill">Sub-project image storage</span></div>
        ${subs.length ? `<form id="imageForm">
          <div class="field"><label>Sub-Project</label><select id="subProjectSelect" name="subProjectId">${subs.map(sp => `<option value="${sp.id}" ${selected && sp.id===selected.id?'selected':''}>${esc((sp.mainProject ? sp.mainProject.name + ' → ' : '') + sp.name)}</option>`).join('')}</select></div>
          <div class="field"><label>Image File</label><input name="file" type="file" accept="image/*" required /></div>
          <div class="field"><label>Image Name</label><input name="name" placeholder="Example: Screen 1" /></div>
          <div class="field"><label>Caption</label><input name="caption" placeholder="Optional caption shown in viewer" /></div>
          <button class="btn" type="submit">Upload & Add to Sequence</button>
        </form>` : '<div class="empty">Create a sub-project first.</div>'}
      </div>
      <div class="card">
        <div class="section-title"><h2>Configured Image Sequence</h2><span class="pill">${selected ? esc(selected.name) : 'No sub-project'}</span></div>
        <p class="small muted">Images are uploaded under sub-projects. Edit sequence numbers to control the exact display order.</p>
        <div id="imageList">${selected && selected.images.length ? selected.images.sort((a,b)=>a.sequence-b.sequence).map(imageRow).join('') : '<div class="empty">No images in this sub-project yet.</div>'}</div>
      </div>
    </div>`;
  const ps = document.getElementById('subProjectSelect');
  if (ps) ps.onchange = () => { state.selectedSubProjectId = ps.value; renderDashboard(); };
  const form = document.getElementById('imageForm');
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const file = fd.get('file');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      await api('/api/admin/images', { method:'POST', body: JSON.stringify({ subProjectId: fd.get('subProjectId'), name: fd.get('name') || file.name, caption: fd.get('caption'), dataUrl }) });
      notify('Image uploaded under selected sub-project.');
      await loadDashboard();
    } catch(err){ notify(err.message,'error'); }
  };
  document.querySelectorAll('[data-save-image]').forEach(b => b.onclick = async () => {
    const imageId = b.dataset.saveImage;
    const seq = document.querySelector(`[data-seq="${imageId}"]`).value;
    const caption = document.querySelector(`[data-caption="${imageId}"]`).value;
    try { await api(`/api/admin/images/${imageId}`, { method:'PUT', body: JSON.stringify({ sequence: seq, caption }) }); notify('Image sequence saved.'); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
  document.querySelectorAll('[data-delete-image]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this image?')) return;
    try { await api(`/api/admin/images/${b.dataset.deleteImage}`, { method:'DELETE' }); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Select an image.'));
    if (file.size > 4 * 1024 * 1024) return reject(new Error('Please use images under 4 MB each for this local prototype.'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read image.'));
    reader.readAsDataURL(file);
  });
}

function imageRow(i) {
  const thumb = i.dataUrl ? `<img src="${i.dataUrl}" alt="${esc(i.name)}" />` : 'BV';
  return `<div class="image-row">
    <div class="image-thumb">${thumb}</div>
    <div><strong>${esc(i.name)}</strong><input data-caption="${i.id}" style="margin-top:6px;width:100%;border:1px solid #c9dfff;border-radius:10px;padding:8px" value="${esc(i.caption || '')}" placeholder="Caption" /></div>
    <div><label class="small muted">Sequence</label><input data-seq="${i.id}" type="number" value="${Number(i.sequence)}" style="width:80px;border:1px solid #c9dfff;border-radius:10px;padding:8px" /></div>
    <div><span class="pill">${esc(i.status)}</span></div>
    <div class="actions"><button class="btn light" data-save-image="${i.id}">Save</button><button class="btn danger" data-delete-image="${i.id}">Delete</button></div>
  </div>`;
}

function renderLinks() {
  const c = document.getElementById('content');
  const activeMains = state.data.mainProjects.filter(p => p.status === 'active');
  c.innerHTML = `
    <div class="grid two">
      <div class="card">
        <div class="section-title"><h2>Generate Custom URL</h2><span class="pill">Valid 48 hours</span></div>
        <form id="linkForm">
          <p class="small muted">Select one or more main projects. The mobile viewer will show the selected main project(s), then their sub-project buttons, then the configured image sequence.</p>
          ${activeMains.map(p => {
            const subCount = p.subProjects.length;
            const imgCount = p.subProjects.reduce((n,s)=>n+s.images.length,0);
            return `<label class="project-btn" style="margin-top:8px"><span style="font-size:14px;color:#073D8E">${esc(p.name)}<span>${subCount} sub-project(s), ${imgCount} image(s)</span></span><input type="checkbox" name="mainProjectIds" value="${p.id}" /></label>`;
          }).join('') || '<div class="empty">No active main projects available.</div>'}
          <br/><button class="btn" type="submit">Generate 48-hour Link</button>
        </form>
        <div id="generatedLink" style="margin-top:14px"></div>
      </div>
      <div class="card">
        <div class="section-title"><h2>Generated Links</h2><span class="pill">${state.data.links.length}</span></div>
        ${state.data.links.length ? state.data.links.map(linkRow).join('') : '<div class="empty">No links generated yet.</div>'}
      </div>
    </div>`;
  document.getElementById('linkForm').onsubmit = async e => {
    e.preventDefault();
    const checked = [...e.target.querySelectorAll('input[name="mainProjectIds"]:checked')].map(x => x.value);
    try {
      const data = await api('/api/admin/links', { method:'POST', body: JSON.stringify({ mainProjectIds: checked }) });
      await navigator.clipboard?.writeText(data.url).catch(()=>{});
      notify('48-hour link generated.');
      await loadDashboard();
      state.tab = 'links';
      renderDashboard();
    } catch(err){ notify(err.message,'error'); }
  };
  document.querySelectorAll('[data-copy-url]').forEach(b => b.onclick = async () => { await navigator.clipboard.writeText(`${location.origin}/view/${b.dataset.copyUrl}`); notify('Link copied.'); });
  document.querySelectorAll('[data-revoke]').forEach(b => b.onclick = async () => {
    try { await api(`/api/admin/links/${b.dataset.revoke}/revoke`, { method:'POST', body:'{}' }); notify('Link revoked.'); await loadDashboard(); }
    catch(err){ notify(err.message,'error'); }
  });
}

function linkRow(l) {
  const names = (l.mainProjectIds || l.projectIds || []).map(id => (state.data.mainProjects.find(p=>p.id===id)||{}).name || id).join(', ');
  return `<div class="link-row">
    <div><strong>${esc(l.status)}</strong><div class="small muted">${esc(names)}</div><div class="copybox">${esc(location.origin + '/view/' + l.token)}</div></div>
    <div><span class="pill">${daysLeft(l.expiresAt)} day(s)</span><div class="small muted">Expires: ${fmt(l.expiresAt)}</div><div class="small muted">Access: ${Number(l.accessCount||0)}</div></div>
    <div class="actions"><button class="btn light" data-copy-url="${l.token}">Copy</button>${l.status==='active'?`<button class="btn danger" data-revoke="${l.id}">Revoke</button>`:''}</div>
  </div>`;
}

function renderLogs() {
  const logs = state.data.accessLogs;
  document.getElementById('content').innerHTML = `<div class="card"><div class="section-title"><h2>Recent Access Logs</h2><span class="pill">Last 100</span></div>${logs.length ? logs.map(log => `<div class="project-row"><div><strong>${esc(log.result)}</strong><div class="small muted">${fmt(log.accessedAt)}</div></div><div class="small muted">${esc(log.ip || '-')}</div><div class="small muted">${esc((log.userAgent||'').slice(0,80))}</div></div>`).join('') : '<div class="empty">No access logs yet.</div>'}</div>`;
}

function renderSettings() {
  const s = state.data.settings || {};
  const logoPreview = s.logoDataUrl
    ? `<img class="settings-logo-preview" src="${s.logoDataUrl}" alt="Logo preview" />`
    : `<div class="settings-logo-empty">No logo uploaded yet</div>`;
  document.getElementById('content').innerHTML = `
    <div class="grid two">
      <div class="card">
        <div class="section-title"><h2>Brand & Display Settings</h2><span class="pill">Editable in 1.0.2</span></div>
        <form id="settingsForm">
          <div class="field"><label>Product Name</label><input name="productName" value="${esc(s.productName || 'Truflux BlueView')}" /></div>
          <div class="field"><label>Release Name</label><input name="releaseName" value="${esc(s.releaseName || '')}" /></div>
          <div class="field"><label>Landing Title</label><input name="landingTitle" value="${esc(s.landingTitle || '')}" /></div>
          <div class="field"><label>Footer Text</label><input name="footerText" value="${esc(s.footerText || 'Truflux BlueView 1.0.2')}" /></div>
          <button class="btn" type="submit">Save Display Settings</button>
        </form>
      </div>
      <div class="card">
        <div class="section-title"><h2>Logo Upload</h2><span class="pill">Shown on all non-viewer pages</span></div>
        <p class="small muted">Upload a PNG, JPG, JPEG, WebP, or SVG logo. It will appear on the admin console, mobile landing pages, sub-project pages, and invalid/expired link pages. The full-screen image viewer remains clean with only &lt;, &gt;, and X.</p>
        <div class="settings-logo-box">${logoPreview}</div>
        <form id="logoForm">
          <div class="field"><label>Upload Logo</label><input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" /></div>
          <button class="btn" type="submit">Upload & Save Logo</button>
          ${s.logoDataUrl ? '<button class="btn light" id="removeLogoBtn" type="button">Remove Logo</button>' : ''}
        </form>
      </div>
    </div>`;
  document.getElementById('settingsForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/api/admin/settings', { method:'PUT', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      notify('Display settings saved.');
      await loadDashboard();
    } catch(err){ notify(err.message,'error'); }
  };
  document.getElementById('logoForm').onsubmit = async e => {
    e.preventDefault();
    const file = new FormData(e.target).get('logo');
    try {
      const dataUrl = await readLogoAsDataUrl(file);
      await api('/api/admin/settings', { method:'PUT', body: JSON.stringify({ logoDataUrl: dataUrl, logoFileName: file.name }) });
      notify('Logo uploaded and saved.');
      await loadDashboard();
    } catch(err){ notify(err.message,'error'); }
  };
  const removeBtn = document.getElementById('removeLogoBtn');
  if (removeBtn) removeBtn.onclick = async () => {
    try {
      await api('/api/admin/settings', { method:'PUT', body: JSON.stringify({ logoDataUrl: '', logoFileName: '' }) });
      notify('Logo removed.');
      await loadDashboard();
    } catch(err){ notify(err.message,'error'); }
  };
}

function readLogoAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Select a logo image.'));
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return reject(new Error('Use PNG, JPG, WebP, or SVG logo files.'));
    if (file.size > 1024 * 1024) return reject(new Error('Please use a logo under 1 MB.'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read logo.'));
    reader.readAsDataURL(file);
  });
}

(async () => { await loadPublicSettings(); if (state.token) loadDashboard(); else renderLogin(); })();
