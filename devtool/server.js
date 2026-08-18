// Airolam Design Inspector — zero-dependency local server
// Run with: node server.js   (needs only Node.js, no npm install)
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 4747;
const ROOT = path.resolve(__dirname, '..');           // Figma_Result/
const PUBLIC = path.join(__dirname, 'public');
const SKIP_DIRS = new Set(['devtool', 'assets', 'node_modules', '.git']);

// ---------- helpers ----------
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
function isFile(p) { try { return fs.statSync(p).isFile(); } catch { return false; } }
function listDirs(p) {
  if (!isDir(p)) return [];
  return fs.readdirSync(p, { withFileTypes: true })
    .filter(e => e.isDirectory() && !SKIP_DIRS.has(e.name))
    .map(e => e.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
function findPreviewFile(dirPath) {
  if (!isDir(dirPath)) return null;
  const hit = fs.readdirSync(dirPath).find(f => /^preview_.*\.(webp|png|jpe?g)$/i.test(f));
  return hit ? path.join(dirPath, hit) : null;
}
function findPreviewRecursive(dirPath, depth = 5) {
  if (depth < 0 || !isDir(dirPath)) return null;
  const direct = findPreviewFile(dirPath);
  if (direct) return direct;
  for (const name of listDirs(dirPath)) {
    const found = findPreviewRecursive(path.join(dirPath, name), depth - 1);
    if (found) return found;
  }
  return null;
}
function cleanName(raw) {
  let s = raw.replace(/^\d+[-_]/, '').replace(/[-_]+/g, ' ').trim();
  if (s === s.toLowerCase()) s = s.replace(/\b\w/g, c => c.toUpperCase());
  return s || raw;
}
function toMediaUrl(absPath) {
  const rel = path.relative(ROOT, absPath).split(path.sep).join('/');
  return '/media/' + rel.split('/').map(encodeURIComponent).join('/');
}

// Recursively flatten a frame folder into sidebar "leaf" entries.
// A leaf is either: a `modules/` folder full of module subfolders,
// or a folder that itself directly contains page.json.
function collectLeaves(dirPath, groupLabel = '') {
  const results = [];
  const modulesDir = path.join(dirPath, 'modules');
  if (isDir(modulesDir)) {
    for (const modName of listDirs(modulesDir)) {
      const modDir = path.join(modulesDir, modName);
      const previewAbs = findPreviewFile(modulesDir); // sibling preview_<name>.webp
      let preview = null;
      const specific = fs.readdirSync(modulesDir).find(f =>
        new RegExp('^preview_' + modName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.(webp|png|jpe?g)$', 'i').test(f));
      if (specific) preview = toMediaUrl(path.join(modulesDir, specific));
      results.push({
        type: 'module',
        groupLabel: groupLabel || 'desktop',
        name: cleanName(modName),
        dir: path.relative(ROOT, modDir).split(path.sep).join('/'),
        preview
      });
    }
    return results;
  }
  if (isFile(path.join(dirPath, 'page.json'))) {
    results.push({
      type: 'page',
      groupLabel: groupLabel || cleanName(path.basename(dirPath)),
      name: cleanName(path.basename(dirPath)),
      dir: path.relative(ROOT, dirPath).split(path.sep).join('/'),
      preview: (() => { const p = findPreviewFile(dirPath); return p ? toMediaUrl(p) : null; })()
    });
    return results;
  }
  // else recurse into children, extending the group label breadcrumb
  for (const child of listDirs(dirPath)) {
    const label = groupLabel ? groupLabel + ' / ' + cleanName(child) : cleanName(child);
    results.push(...collectLeaves(path.join(dirPath, child), label));
  }
  return results;
}

function getFrames() {
  return listDirs(ROOT).map(name => {
    const dirAbs = path.join(ROOT, name);
    const previewAbs = findPreviewRecursive(dirAbs);
    const leafCount = collectLeaves(dirAbs).length;
    return {
      id: name,
      name: cleanName(name),
      preview: previewAbs ? toMediaUrl(previewAbs) : null,
      itemCount: leafCount
    };
  });
}

function getFrameDetail(id) {
  const dirAbs = path.join(ROOT, id);
  if (!isDir(dirAbs)) return null;
  return { id, name: cleanName(id), items: collectLeaves(dirAbs) };
}

function getLeafDetail(relDir) {
  const dirAbs = path.join(ROOT, relDir);
  if (!isDir(dirAbs) || !dirAbs.startsWith(ROOT)) return null;
  const out = { dir: relDir, name: cleanName(path.basename(dirAbs)), content: null, page: null, skeleton: null, assets: [] };

  const contentPath = path.join(dirAbs, 'content.json');
  if (isFile(contentPath)) {
    try { out.content = JSON.parse(fs.readFileSync(contentPath, 'utf8')); } catch { out.content = { error: 'Could not parse content.json' }; }
  }
  const pagePath = path.join(dirAbs, 'page.json');
  if (isFile(pagePath)) {
    try { out.page = JSON.parse(fs.readFileSync(pagePath, 'utf8')); } catch { out.page = { error: 'Could not parse page.json' }; }
  }
  const skelPath = path.join(dirAbs, 'layout-skeleton.txt');
  if (isFile(skelPath)) {
    out.skeleton = fs.readFileSync(skelPath, 'utf8');
  }
  const assetsDir = path.join(dirAbs, 'assets');
  if (isDir(assetsDir)) {
    out.assets = fs.readdirSync(assetsDir)
      .filter(f => /\.(webp|png|jpe?g|svg)$/i.test(f))
      .sort()
      .map(f => ({ name: f, url: toMediaUrl(path.join(assetsDir, f)) }));
  }
  return out;
}

// ---------- static + media serving ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8'
};
function serveFile(res, absPath) {
  const ext = path.extname(absPath).toLowerCase();
  fs.readFile(absPath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}
function sendJSON(res, obj, status = 200) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = decodeURIComponent(parsed.pathname);

  if (pathname === '/' || pathname === '/index.html') return serveFile(res, path.join(PUBLIC, 'index.html'));
  if (pathname === '/style.css') return serveFile(res, path.join(PUBLIC, 'style.css'));
  if (pathname === '/app.js') return serveFile(res, path.join(PUBLIC, 'app.js'));

  if (pathname === '/api/frames') return sendJSON(res, getFrames());

  if (pathname.startsWith('/api/frame/')) {
    const id = pathname.replace('/api/frame/', '');
    const detail = getFrameDetail(id);
    return detail ? sendJSON(res, detail) : sendJSON(res, { error: 'not found' }, 404);
  }

  if (pathname === '/api/module') {
    const rel = (parsed.query.dir || '').toString();
    const abs = path.resolve(ROOT, rel);
    if (!abs.startsWith(ROOT)) return sendJSON(res, { error: 'invalid path' }, 400);
    const detail = getLeafDetail(rel);
    return detail ? sendJSON(res, detail) : sendJSON(res, { error: 'not found' }, 404);
  }

  if (pathname.startsWith('/media/')) {
    const rel = pathname.replace('/media/', '');
    const abs = path.resolve(ROOT, rel);
    if (!abs.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
    return serveFile(res, abs);
  }

  res.writeHead(404); res.end('Not found');
});

server.listen(PORT, () => {
  console.log('');
  console.log('  Airolam Design Inspector running');
  console.log('  -> http://localhost:' + PORT);
  console.log('  Scanning: ' + ROOT);
  console.log('  (New frames/modules dropped into this folder appear automatically — just refresh.)');
  console.log('');
});
