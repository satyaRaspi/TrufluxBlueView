const root = document.getElementById('viewerApp');
const token = location.pathname.split('/').pop();
let data = null;
let currentMainProject = null;
let currentSubProject = null;
let index = 0;

const esc = (s='') => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const fmt = (iso) => iso ? new Date(iso).toLocaleString() : '';

async function load() {
  try {
    const res = await fetch(`/api/view/${token}`);
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || 'This link cannot be opened.');
    data = payload;
    renderMainLanding();
  } catch (err) { renderError(err.message); }
}

function headerHtml(title, sub='') {
  const settings = data.settings || {};
  return `<header class="viewer-header">
    <div><div class="viewer-brand">${esc(settings.productName || 'Truflux BlueView')}</div><div class="expiry">Valid until ${fmt(data.link.expiresAt)}</div></div>
    <div class="pill" style="background:#fff;color:#073D8E">1.0.0</div>
  </header>`;
}

function renderMainLanding() {
  currentMainProject = null;
  currentSubProject = null;
  const settings = data.settings || {};
  const mainProjects = data.mainProjects || data.projects || [];
  root.innerHTML = `
    <main class="viewer-shell">
      ${headerHtml()}
      <section class="landing">
        <div class="landing-card">
          <h1>${esc(settings.landingTitle || 'Project Image Viewer')}</h1>
          <p>Select a main project to view its sub-projects/screens.</p>
          <div style="margin-top:18px">
            ${mainProjects.length ? mainProjects.map(p => {
              const subCount = (p.subProjects || []).length;
              const imgCount = (p.subProjects || []).reduce((n,s)=>n+(s.images?s.images.length:0),0);
              return `<button class="project-btn" data-main-project="${p.id}">
                <span>${esc(p.name)}<span>${esc(p.description || `${subCount} sub-project(s), ${imgCount} image(s)`)}</span></span>
                <b>›</b>
              </button>`;
            }).join('') : '<div class="empty" style="color:#073D8E;background:#fff">No active main projects are available for this link.</div>'}
          </div>
        </div>
      </section>
      <footer class="viewer-footer">${esc(settings.footerText || 'Truflux BlueView 1.0.0')}</footer>
    </main>`;
  document.querySelectorAll('[data-main-project]').forEach(btn => btn.onclick = () => {
    currentMainProject = mainProjects.find(p => p.id === btn.dataset.mainProject);
    renderSubProjectLanding();
  });
}

function renderSubProjectLanding() {
  const subProjects = (currentMainProject && currentMainProject.subProjects) || [];
  root.innerHTML = `
    <main class="viewer-shell">
      ${headerHtml()}
      <section class="landing">
        <div class="landing-card">
          <button class="btn light" id="backToMain" style="margin-bottom:14px">‹ Main Projects</button>
          <h1>${esc(currentMainProject.name)}</h1>
          <p>Select a sub-project/screen group to view its configured image sequence.</p>
          <div style="margin-top:18px">
            ${subProjects.length ? subProjects.map(sp => `
              <button class="project-btn" data-sub-project="${sp.id}">
                <span>${esc(sp.name)}<span>${esc(sp.description || `${(sp.images||[]).length} image(s)`)}</span></span>
                <b>›</b>
              </button>`).join('') : '<div class="empty" style="color:#073D8E;background:#fff">No active sub-projects are configured.</div>'}
          </div>
        </div>
      </section>
      <footer class="viewer-footer">Truflux BlueView 1.0.0</footer>
    </main>`;
  document.getElementById('backToMain').onclick = renderMainLanding;
  document.querySelectorAll('[data-sub-project]').forEach(btn => btn.onclick = () => {
    currentSubProject = subProjects.find(p => p.id === btn.dataset.subProject);
    index = 0;
    renderImage();
  });
}

function renderImage() {
  const images = (currentSubProject && currentSubProject.images) || [];
  const img = images[index];
  root.innerHTML = `
    <main class="image-view">
      <div class="image-top">
        <button class="circle-btn" id="backToSubs" title="Back to sub-projects">‹</button>
        <div style="text-align:center"><strong>${esc(currentSubProject.name)}</strong><div class="small muted" style="color:rgba(255,255,255,.65)">${esc(currentMainProject.name)}</div><div class="small muted" style="color:rgba(255,255,255,.65)">${images.length ? index + 1 : 0} of ${images.length}</div></div>
        <button class="circle-btn xbtn" id="exitBtn" title="Exit">×</button>
      </div>
      <section class="image-stage">
        ${images.length ? renderSlide(img) : `<div class="placeholder-slide"><div><h2>No Images</h2><p>This sub-project has no active images configured.</p></div></div>`}
        ${images.length > 1 ? `<button class="nav-arrow left" id="prevBtn">‹</button><button class="nav-arrow right" id="nextBtn">›</button>` : ''}
      </section>
      <div class="image-bottom">
        <h3>${esc(img ? img.name : 'No image')}</h3>
        <p>${esc(img ? img.caption || '' : 'Please contact the administrator.')}</p>
        <span class="counter">${images.length ? `Image ${index + 1} of ${images.length}` : 'Image 0 of 0'}</span>
      </div>
    </main>`;
  document.getElementById('backToSubs').onclick = renderSubProjectLanding;
  document.getElementById('exitBtn').onclick = renderSubProjectLanding;
  const prev = document.getElementById('prevBtn');
  const next = document.getElementById('nextBtn');
  if (prev) prev.onclick = previous;
  if (next) next.onclick = nextImage;
}

function renderSlide(img) {
  if (img.dataUrl) return `<img src="${img.dataUrl}" alt="${esc(img.name)}" />`;
  return `<div class="placeholder-slide"><div><h2>${esc(img.name)}</h2><p>${esc(img.caption || 'Upload an image from the admin settings screen.')}</p></div></div>`;
}

function previous() {
  const images = currentSubProject.images || [];
  if (!images.length) return;
  index = (index - 1 + images.length) % images.length;
  renderImage();
}
function nextImage() {
  const images = currentSubProject.images || [];
  if (!images.length) return;
  index = (index + 1) % images.length;
  renderImage();
}

let touchStartX = null;
document.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!currentSubProject || touchStartX === null) return;
  const dx = e.changedTouches[0].screenX - touchStartX;
  if (Math.abs(dx) > 60) dx > 0 ? previous() : nextImage();
  touchStartX = null;
}, { passive: true });
document.addEventListener('keydown', e => {
  if (!currentSubProject) return;
  if (e.key === 'ArrowLeft') previous();
  if (e.key === 'ArrowRight') nextImage();
  if (e.key === 'Escape') renderSubProjectLanding();
});

function renderError(message) {
  root.innerHTML = `
    <main class="error-page">
      <div class="error-card">
        <div class="logo" style="margin:0 auto 14px">BV</div>
        <h1>Access Link Not Available</h1>
        <p>${esc(message)}</p>
        <p class="small">Please contact the administrator for a fresh 48-hour link.</p>
      </div>
    </main>`;
}

load();
