const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DB_FILE = path.join(ROOT, 'data', 'db.json');
const MAX_BODY_BYTES = 25 * 1024 * 1024;
const SESSION_HOURS = 12;
const LINK_HOURS = 48;

function nowIso() { return new Date().toISOString(); }
function id(prefix = 'id') { return `${prefix}-${crypto.randomBytes(8).toString('hex')}`; }
function token() { return crypto.randomBytes(24).toString('hex'); }

function defaultDb() {
  return {
    settings: {
      productName: 'Truflux BlueView',
      version: '1.0.2',
      releaseName: 'Project Image Sequence Viewer',
      theme: 'blue',
      primaryColor: '#0B5ED7',
      landingTitle: 'Project Image Viewer',
      footerText: 'Truflux BlueView 1.0.2',
      logoDataUrl: '',
      logoFileName: ''
    },
    users: [{ id: 'admin-1', username: 'admin', password: 'admin123', role: 'admin' }],
    mainProjects: [],
    subProjects: [],
    images: [],
    links: [],
    sessions: [],
    accessLogs: []
  };
}

function migrateDb(db) {
  const base = defaultDb();
  db.settings = { ...base.settings, ...(db.settings || {}) };
  db.settings.version = '1.0.2';
  if (!db.settings.footerText || /1\.0\.[01]/.test(db.settings.footerText)) db.settings.footerText = 'Truflux BlueView 1.0.2';
  db.settings.logoDataUrl = db.settings.logoDataUrl || '';
  db.settings.logoFileName = db.settings.logoFileName || '';
  db.users = db.users && db.users.length ? db.users : base.users;
  db.links = db.links || [];
  db.sessions = db.sessions || [];
  db.accessLogs = db.accessLogs || [];
  db.images = db.images || [];

  // Backward compatibility for the original flat project model.
  if (!Array.isArray(db.mainProjects)) db.mainProjects = [];
  if (!Array.isArray(db.subProjects)) db.subProjects = [];
  if (Array.isArray(db.projects) && db.projects.length && !db.mainProjects.length) {
    db.projects.forEach(p => {
      const mainId = p.id.startsWith('main-') ? p.id : `main-${p.id}`;
      const subId = p.id;
      db.mainProjects.push({
        id: mainId,
        name: p.name,
        code: p.code,
        description: p.description || '',
        status: p.status || 'active',
        createdAt: p.createdAt || nowIso(),
        createdBy: p.createdBy || 'migration'
      });
      db.subProjects.push({
        id: subId,
        mainProjectId: mainId,
        name: p.name,
        code: `${p.code || 'SCREEN'}-SUB`,
        description: 'Migrated screen/project from BlueView 1.0.0 flat structure.',
        status: p.status || 'active',
        sequence: 1,
        createdAt: p.createdAt || nowIso(),
        createdBy: p.createdBy || 'migration'
      });
    });
    db.images = db.images.map(i => ({ ...i, subProjectId: i.subProjectId || i.projectId }));
    db.links = db.links.map(l => ({
      ...l,
      mainProjectIds: l.mainProjectIds || (l.projectIds || []).map(pid => {
        const sp = db.subProjects.find(s => s.id === pid);
        return sp ? sp.mainProjectId : pid;
      })
    }));
  }
  delete db.projects;
  db.images = db.images.map(i => ({ ...i, subProjectId: i.subProjectId || i.projectId || '' }));
  db.links = db.links.map(l => ({ ...l, mainProjectIds: l.mainProjectIds || l.projectIds || [] }));
  return db;
}

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(seedDb(), null, 2));
  }
  const db = migrateDb(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
  writeDb(db);
  return db;
}

function seedDb() {
  const db = defaultDb();
  db.mainProjects = [{
    id: 'main-raksha',
    name: 'Raksha-Secure-gig-ID',
    code: 'RAKSHA-SECURE-GIG-ID',
    description: 'Main project containing Raksha mobile and police workflow screens.',
    status: 'active',
    createdAt: '2026-06-01T00:00:00.000Z'
  }];
  db.subProjects = [
    { id: 'sub-raksha-login', mainProjectId: 'main-raksha', name: 'Raksha-Login-Screen', code: 'RAKSHA-LOGIN', description: 'Login and OTP screens.', status: 'active', sequence: 1, createdAt: '2026-06-01T00:00:00.000Z' },
    { id: 'sub-raksha-registration', mainProjectId: 'main-raksha', name: 'Raksha-Registration-Screen', code: 'RAKSHA-REG', description: 'Worker registration screens.', status: 'active', sequence: 2, createdAt: '2026-06-01T00:00:00.000Z' },
    { id: 'sub-raksha-police', mainProjectId: 'main-raksha', name: 'Raksha-Police-Approval', code: 'RAKSHA-POLICE', description: 'Police review and approval screens.', status: 'active', sequence: 3, createdAt: '2026-06-01T00:00:00.000Z' }
  ];
  db.images = [
    { id: 'img-login-1', subProjectId: 'sub-raksha-login', name: 'Login Screen 1', caption: 'Phone number and OTP login.', dataUrl: '', sequence: 1, status: 'active' },
    { id: 'img-reg-1', subProjectId: 'sub-raksha-registration', name: 'Registration Screen 1', caption: 'Worker profile registration.', dataUrl: '', sequence: 1, status: 'active' },
    { id: 'img-police-1', subProjectId: 'sub-raksha-police', name: 'Police Approval Screen 1', caption: 'Police approval dashboard.', dataUrl: '', sequence: 1, status: 'active' }
  ];
  return db;
}

function writeDb(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' });
  res.end(body);
}
function sendText(res, status, text) { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text); }

function getBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) { reject(new Error('Request body too large. Please upload smaller images or fewer images at a time.')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8') || '{}';
      try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON body.')); }
    });
    req.on('error', reject);
  });
}

function cleanExpiredSessions(db) { const ts = Date.now(); db.sessions = db.sessions.filter(s => new Date(s.expiresAt).getTime() > ts); }
function requireAdmin(req, res, db) {
  const auth = req.headers.authorization || '';
  const sessionToken = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  cleanExpiredSessions(db);
  const session = db.sessions.find(s => s.token === sessionToken && s.role === 'admin');
  if (!session) { sendJson(res, 401, { error: 'Unauthorized. Please login again.' }); return null; }
  return session;
}

function publicMainProjectPayload(db, allowedMainProjectIds) {
  const allowed = new Set(allowedMainProjectIds || []);
  return db.mainProjects
    .filter(mp => mp.status === 'active' && (allowed.size === 0 || allowed.has(mp.id)))
    .map(mp => {
      const subProjects = db.subProjects
        .filter(sp => sp.mainProjectId === mp.id && sp.status === 'active')
        .sort((a, b) => Number(a.sequence || 0) - Number(b.sequence || 0))
        .map(sp => ({
          ...sp,
          images: db.images
            .filter(i => i.subProjectId === sp.id && i.status === 'active')
            .sort((a, b) => Number(a.sequence) - Number(b.sequence))
            .map(i => ({ id: i.id, name: i.name, caption: i.caption, dataUrl: i.dataUrl, sequence: i.sequence }))
        }));
      return { ...mp, subProjects };
    });
}

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  return { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon' }[ext] || 'application/octet-stream';
}
function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  if (urlPath === '/') urlPath = '/index.html';
  if (urlPath.startsWith('/view/')) urlPath = '/viewer.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) return sendText(res, 403, 'Forbidden');
  fs.readFile(filePath, (err, data) => { if (err) return sendText(res, 404, 'Not found'); res.writeHead(200, { 'Content-Type': mimeFor(filePath) }); res.end(data); });
}

async function handleApi(req, res) {
  const db = readDb();
  const url = new URL(req.url, `http://${req.headers.host}`);
  const method = req.method;

  try {
    if (method === 'GET' && url.pathname === '/api/health') return sendJson(res, 200, { ok: true, name: 'Truflux BlueView', version: '1.0.2', structure: 'main-project/sub-project/image-sequence', time: nowIso() });

    if (method === 'GET' && url.pathname === '/api/settings') return sendJson(res, 200, { settings: db.settings });

    if (method === 'POST' && url.pathname === '/api/login') {
      const body = await getBody(req);
      const user = db.users.find(u => u.username === body.username && u.password === body.password);
      if (!user) return sendJson(res, 401, { error: 'Invalid username or password.' });
      cleanExpiredSessions(db);
      const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000).toISOString();
      const s = { id: id('sess'), token: token(), userId: user.id, role: user.role, createdAt: nowIso(), expiresAt };
      db.sessions.push(s); writeDb(db);
      return sendJson(res, 200, { token: s.token, expiresAt, user: { username: user.username, role: user.role } });
    }

    if (method === 'GET' && url.pathname === '/api/admin/bootstrap') {
      const session = requireAdmin(req, res, db); if (!session) return;
      const mainProjects = db.mainProjects.map(mp => ({
        ...mp,
        subProjects: db.subProjects
          .filter(sp => sp.mainProjectId === mp.id)
          .sort((a,b)=>Number(a.sequence||0)-Number(b.sequence||0))
          .map(sp => ({ ...sp, images: db.images.filter(i => i.subProjectId === sp.id).sort((a,b)=>Number(a.sequence)-Number(b.sequence)) }))
      }));
      const subProjects = db.subProjects.map(sp => ({ ...sp, mainProject: db.mainProjects.find(mp => mp.id === sp.mainProjectId) || null, images: db.images.filter(i => i.subProjectId === sp.id).sort((a,b)=>Number(a.sequence)-Number(b.sequence)) }));
      const links = db.links.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
      return sendJson(res, 200, { settings: db.settings, mainProjects, subProjects, images: db.images, links, accessLogs: db.accessLogs.slice(-100).reverse() });
    }


    if (method === 'PUT' && url.pathname === '/api/admin/settings') {
      const session = requireAdmin(req, res, db); if (!session) return;
      const body = await getBody(req);
      const allowed = ['productName', 'releaseName', 'landingTitle', 'footerText', 'primaryColor', 'logoDataUrl', 'logoFileName'];
      allowed.forEach(k => {
        if (body[k] !== undefined) db.settings[k] = body[k];
      });
      db.settings.version = '1.0.2';
      db.settings.updatedAt = nowIso();
      db.settings.updatedBy = session.userId;
      writeDb(db);
      return sendJson(res, 200, { settings: db.settings });
    }

    if (method === 'POST' && url.pathname === '/api/admin/main-projects') {
      const session = requireAdmin(req, res, db); if (!session) return;
      const body = await getBody(req);
      if (!body.name || !body.code) return sendJson(res, 400, { error: 'Main project name and code are required.' });
      const mainProject = { id: id('main'), name: body.name.trim(), code: body.code.trim(), description: body.description || '', status: body.status || 'active', createdAt: nowIso(), createdBy: session.userId };
      db.mainProjects.push(mainProject); writeDb(db); return sendJson(res, 201, { mainProject });
    }

    if (method === 'PUT' && url.pathname.startsWith('/api/admin/main-projects/')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const mainProjectId = url.pathname.split('/').pop();
      const body = await getBody(req);
      const mainProject = db.mainProjects.find(p => p.id === mainProjectId);
      if (!mainProject) return sendJson(res, 404, { error: 'Main project not found.' });
      Object.assign(mainProject, { name: body.name ?? mainProject.name, code: body.code ?? mainProject.code, description: body.description ?? mainProject.description, status: body.status ?? mainProject.status, updatedAt: nowIso() });
      writeDb(db); return sendJson(res, 200, { mainProject });
    }

    if (method === 'DELETE' && url.pathname.startsWith('/api/admin/main-projects/')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const mainProjectId = url.pathname.split('/').pop();
      const subIds = db.subProjects.filter(s => s.mainProjectId === mainProjectId).map(s => s.id);
      db.mainProjects = db.mainProjects.filter(p => p.id !== mainProjectId);
      db.subProjects = db.subProjects.filter(s => s.mainProjectId !== mainProjectId);
      db.images = db.images.filter(i => !subIds.includes(i.subProjectId));
      db.links.forEach(l => { l.mainProjectIds = (l.mainProjectIds || []).filter(pid => pid !== mainProjectId); });
      writeDb(db); return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && url.pathname === '/api/admin/sub-projects') {
      const session = requireAdmin(req, res, db); if (!session) return;
      const body = await getBody(req);
      if (!body.mainProjectId || !body.name || !body.code) return sendJson(res, 400, { error: 'Main project, sub-project name, and code are required.' });
      const mainProject = db.mainProjects.find(p => p.id === body.mainProjectId);
      if (!mainProject) return sendJson(res, 404, { error: 'Main project not found.' });
      const existing = db.subProjects.filter(s => s.mainProjectId === body.mainProjectId);
      const subProject = { id: id('sub'), mainProjectId: body.mainProjectId, name: body.name.trim(), code: body.code.trim(), description: body.description || '', status: body.status || 'active', sequence: Number(body.sequence || existing.length + 1), createdAt: nowIso(), createdBy: session.userId };
      db.subProjects.push(subProject); writeDb(db); return sendJson(res, 201, { subProject });
    }

    if (method === 'PUT' && url.pathname.startsWith('/api/admin/sub-projects/')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const subProjectId = url.pathname.split('/').pop();
      const body = await getBody(req);
      const subProject = db.subProjects.find(s => s.id === subProjectId);
      if (!subProject) return sendJson(res, 404, { error: 'Sub-project not found.' });
      Object.assign(subProject, { mainProjectId: body.mainProjectId ?? subProject.mainProjectId, name: body.name ?? subProject.name, code: body.code ?? subProject.code, description: body.description ?? subProject.description, status: body.status ?? subProject.status, sequence: body.sequence !== undefined ? Number(body.sequence) : subProject.sequence, updatedAt: nowIso() });
      writeDb(db); return sendJson(res, 200, { subProject });
    }

    if (method === 'DELETE' && url.pathname.startsWith('/api/admin/sub-projects/')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const subProjectId = url.pathname.split('/').pop();
      db.subProjects = db.subProjects.filter(s => s.id !== subProjectId);
      db.images = db.images.filter(i => i.subProjectId !== subProjectId);
      writeDb(db); return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && url.pathname === '/api/admin/images') {
      const session = requireAdmin(req, res, db); if (!session) return;
      const body = await getBody(req);
      if (!body.subProjectId || !body.dataUrl) return sendJson(res, 400, { error: 'Sub-project and image are required.' });
      const sp = db.subProjects.find(s => s.id === body.subProjectId);
      if (!sp) return sendJson(res, 404, { error: 'Sub-project not found.' });
      const existing = db.images.filter(i => i.subProjectId === body.subProjectId);
      const image = { id: id('img'), subProjectId: body.subProjectId, name: body.name || `Image ${existing.length + 1}`, caption: body.caption || '', dataUrl: body.dataUrl, sequence: Number(body.sequence || existing.length + 1), status: body.status || 'active', createdAt: nowIso(), createdBy: session.userId };
      db.images.push(image); writeDb(db); return sendJson(res, 201, { image });
    }

    if (method === 'PUT' && url.pathname.startsWith('/api/admin/images/')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const imageId = url.pathname.split('/').pop();
      const body = await getBody(req);
      const image = db.images.find(i => i.id === imageId);
      if (!image) return sendJson(res, 404, { error: 'Image not found.' });
      Object.assign(image, { name: body.name ?? image.name, caption: body.caption ?? image.caption, sequence: body.sequence !== undefined ? Number(body.sequence) : image.sequence, status: body.status ?? image.status, subProjectId: body.subProjectId ?? image.subProjectId, updatedAt: nowIso() });
      writeDb(db); return sendJson(res, 200, { image });
    }

    if (method === 'DELETE' && url.pathname.startsWith('/api/admin/images/')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const imageId = url.pathname.split('/').pop();
      db.images = db.images.filter(i => i.id !== imageId); writeDb(db); return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && url.pathname === '/api/admin/links') {
      const session = requireAdmin(req, res, db); if (!session) return;
      const body = await getBody(req);
      const mainProjectIds = Array.isArray(body.mainProjectIds) ? body.mainProjectIds : [];
      if (!mainProjectIds.length) return sendJson(res, 400, { error: 'Select at least one main project for this link.' });
      const createdAt = nowIso();
      const expiresAt = new Date(Date.now() + LINK_HOURS * 60 * 60 * 1000).toISOString();
      const link = { id: id('link'), token: token(), mainProjectIds, status: 'active', createdAt, expiresAt, createdBy: session.userId, accessCount: 0, lastAccessed: '' };
      db.links.push(link); writeDb(db); return sendJson(res, 201, { link, url: `${url.origin}/view/${link.token}` });
    }

    if (method === 'POST' && url.pathname.startsWith('/api/admin/links/') && url.pathname.endsWith('/revoke')) {
      const session = requireAdmin(req, res, db); if (!session) return;
      const linkId = url.pathname.split('/')[4];
      const link = db.links.find(l => l.id === linkId);
      if (!link) return sendJson(res, 404, { error: 'Link not found.' });
      link.status = 'revoked'; link.revokedAt = nowIso(); writeDb(db); return sendJson(res, 200, { link });
    }

    if (method === 'GET' && url.pathname.startsWith('/api/view/')) {
      const viewToken = url.pathname.split('/').pop();
      const link = db.links.find(l => l.token === viewToken);
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
      const ua = req.headers['user-agent'] || '';
      if (!link) return sendJson(res, 404, { error: 'Invalid access link.', settings: db.settings });
      const expired = new Date(link.expiresAt).getTime() < Date.now();
      if (expired) link.status = 'expired';
      if (link.status !== 'active') {
        db.accessLogs.push({ id: id('log'), token: viewToken, result: link.status, ip, userAgent: ua, accessedAt: nowIso() }); writeDb(db);
        return sendJson(res, 403, { error: link.status === 'expired' ? 'This access link has expired.' : 'This access link is not active.', status: link.status, expiresAt: link.expiresAt, settings: db.settings });
      }
      link.accessCount = Number(link.accessCount || 0) + 1; link.lastAccessed = nowIso();
      db.accessLogs.push({ id: id('log'), token: viewToken, result: 'success', ip, userAgent: ua, accessedAt: nowIso() });
      const mainProjects = publicMainProjectPayload(db, link.mainProjectIds || link.projectIds || []);
      writeDb(db); return sendJson(res, 200, { settings: db.settings, link: { expiresAt: link.expiresAt }, mainProjects });
    }

    return sendJson(res, 404, { error: 'API endpoint not found.' });
  } catch (e) { return sendJson(res, 500, { error: e.message || 'Server error.' }); }
}

const server = http.createServer((req, res) => req.url.startsWith('/api/') ? handleApi(req, res) : serveStatic(req, res));
server.listen(PORT, () => {
  console.log(`Truflux BlueView 1.0.2 running at http://localhost:${PORT}`);
  console.log('Admin login: admin / admin123');
});
