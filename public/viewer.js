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
    if (!res.ok) { data = payload.settings ? { settings: payload.settings } : data; throw new Error(payload.error || 'This link cannot be opened.'); }
    data = payload;
    renderMainLanding();
  } catch (err) { renderError(err.message); }
}

function logoHtml(settings = {}) {
  return settings.logoDataUrl
    ? `<img class="viewer-logo-img" src="${settings.logoDataUrl}" alt="${esc(settings.productName || 'Truflux BlueView')} logo" />`
    : `<div class="viewer-logo-fallback">BV</div>`;
}

function headerHtml(title, sub='') {
  const settings = data.settings || {};
  return `<header class="viewer-header">
    <div class="viewer-brand-wrap">${logoHtml(settings)}<div><div class="viewer-brand">${esc(settings.productName || 'Truflux BlueView')}</div><div class="expiry">Valid until ${fmt(data.link.expiresAt)}</div></div></div>
    <div class="pill" style="background:#fff;color:#073D8E">1.0.2</div>
  </header>`;
}

async function enterBrowserFullscreen() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
    }
  } catch (_) {
    // Browser may block fullscreen; the app still uses a full-viewport viewer.
  }
}

async function exitBrowserFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch (_) {}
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
      <footer class="viewer-footer">${esc(settings.footerText || 'Truflux BlueView 1.0.2')}</footer>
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
      <footer class="viewer-footer">Truflux BlueView 1.0.2</footer>
    </main>`;
  document.getElementById('backToMain').onclick = renderMainLanding;
  document.querySelectorAll('[data-sub-project]').forEach(btn => btn.onclick = async () => {
    currentSubProject = subProjects.find(p => p.id === btn.dataset.subProject);
    index = 0;
    await enterBrowserFullscreen();
    renderImage();
  });
}

function renderImage() {
  const images = (currentSubProject && currentSubProject.images) || [];
  const img = images[index];
  root.innerHTML = `
    <main class="image-view fullscreen-only">
      <section class="image-stage fullscreen-stage">
        ${images.length ? renderSlide(img) : `<div class="placeholder-slide"><div><h2>No Images</h2><p>This sub-project has no active images configured.</p></div></div>`}
        <button class="viewer-control nav-arrow left" id="prevBtn" aria-label="Previous image">&lt;</button>
        <button class="viewer-control nav-arrow right" id="nextBtn" aria-label="Next image">&gt;</button>
        <button class="viewer-control exit-control" id="exitBtn" aria-label="Exit viewer">X</button>
      </section>
    </main>`;
  document.getElementById('exitBtn').onclick = async () => { await exitBrowserFullscreen(); renderSubProjectLanding(); };
  document.getElementById('prevBtn').onclick = previous;
  document.getElementById('nextBtn').onclick = nextImage;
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
  if (e.key === 'Escape') { exitBrowserFullscreen(); renderSubProjectLanding(); }
});

function renderError(message) {
  root.innerHTML = `
    <main class="error-page">
      <div class="error-card">
        ${data && data.settings ? logoHtml(data.settings) : `<div class="viewer-logo-fallback large">BV</div>`}
        <h1>Access Link Not Available</h1>
        <p>${esc(message)}</p>
        <p class="small">Please contact the administrator for a fresh 48-hour link.</p>
      </div>
    </main>`;
}

load();
