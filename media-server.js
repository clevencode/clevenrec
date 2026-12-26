/**
 * Servidor HTTP local para visualizar mídia do PC (Files → aba PC).
 * Porta 8788. Só serve caminhos sob roots allowlisted.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pipeline } = require('stream');
const { URL } = require('url');

const MEDIA_PORT = 8788;

const MEDIA_EXT = {
  image: new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg']),
  audio: new Set(['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus']),
  video: new Set(['mp4', 'webm', 'mkv', 'mov', '3gp', 'm4v']),
  pdf: new Set(['pdf']),
  text: new Set(['txt', 'md', 'json', 'xml', 'csv', 'log']),
};

function extOf(name) {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

function kindOf(name) {
  const ext = extOf(name);
  for (const [kind, set] of Object.entries(MEDIA_EXT)) {
    if (set.has(ext)) return kind;
  }
  return null;
}

function mimeOf(name) {
  const ext = extOf(name);
  const map = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml',
    mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac',
    ogg: 'audio/ogg', m4a: 'audio/mp4', opus: 'audio/ogg',
    mp4: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska',
    mov: 'video/quicktime', '3gp': 'video/3gpp', m4v: 'video/mp4',
    pdf: 'application/pdf',
    txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8',
    json: 'application/json; charset=utf-8', xml: 'application/xml; charset=utf-8',
    csv: 'text/csv; charset=utf-8', log: 'text/plain; charset=utf-8',
  };
  return map[ext] || 'application/octet-stream';
}

/**
 * Só a própria página fala com os servidores. Sem isto, um site aberto no navegador
 * leria as pastas do PC: direto (Origin) ou com um domínio apontado para este IP (Host).
 */
function isTrustedRequest(req) {
  const host = String(req.headers.host || '').toLowerCase();
  const name = host.replace(/:\d+$/, '');
  const machine = os.hostname().toLowerCase();
  const known = /^\d{1,3}(\.\d{1,3}){3}$/.test(name) || ['localhost', machine, `${machine}.local`].includes(name);
  const { origin } = req.headers;
  return known && (!origin || origin.toLowerCase() === `http://${host}`);
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function resolveUnderRoots(rawPath, roots) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  let resolved;
  try {
    resolved = path.resolve(rawPath);
  } catch (_) {
    return null;
  }
  const allow = (roots || [])
    .map((r) => {
      try {
        return path.resolve(r.path || r);
      } catch (_) {
        return null;
      }
    })
    .filter(Boolean);
  for (const root of allow) {
    const rel = path.relative(root, resolved);
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
      return resolved;
    }
  }
  return null;
}

function listDir(dirPath) {
  const entries = [];
  let names;
  try {
    names = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (err) {
    throw new Error(err.message || 'Não foi possível ler a pasta.');
  }
  for (const d of names) {
    if (d.name === '.' || d.name === '..') continue;
    if (d.name.startsWith('.')) continue;
    const full = path.join(dirPath, d.name);
    let st;
    try {
      st = fs.statSync(full);
    } catch (_) {
      continue;
    }
    const isDir = st.isDirectory();
    entries.push({
      name: d.name,
      path: full,
      isDir,
      size: isDir ? 0 : st.size,
      mtimeMs: st.mtimeMs,
      kind: isDir ? 'folder' : (kindOf(d.name) || 'other'),
    });
  }
  entries.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
  return entries;
}

function sendFile(req, res, filePath) {
  let st;
  try {
    st = fs.statSync(filePath);
  } catch (_) {
    res.writeHead(404);
    return res.end('Not found');
  }
  if (!st.isFile()) {
    res.writeHead(400);
    return res.end('Not a file');
  }

  const mime = mimeOf(path.basename(filePath));
  const total = st.size;
  const range = req.headers.range;
  const headers = {
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=60',
    'X-Content-Type-Options': 'nosniff',
  };
  // Um SVG baixado pode trazer script; aberto sozinho, fica sem permissões.
  if (mime === 'image/svg+xml') headers['Content-Security-Policy'] = 'sandbox';
  // Arquivo bloqueado ou leitor que desiste a meio: encerra só esta resposta, não a app.
  const send = (options) => pipeline(fs.createReadStream(filePath, options), res, () => {});

  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m) {
      res.writeHead(416);
      return res.end();
    }
    let start = m[1] ? parseInt(m[1], 10) : 0;
    let end = m[2] ? parseInt(m[2], 10) : total - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      return res.end();
    }
    end = Math.min(end, total - 1);
    res.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': end - start + 1,
    });
    send({ start, end });
    return;
  }

  res.writeHead(200, { ...headers, 'Content-Length': total });
  send();
}

function browserHtml(port) {
  return `<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Filink · Mídia PC</title>
<style>
  :root { color-scheme: dark; --bg:#0a0a0a; --panel:#131313; --hover:#202020; --line:#2a2a2a; --text:#f2f2f2; --muted:#a3a3a3; --accent:#ffffff; --on-accent:#0a0a0a; }
  @media (prefers-color-scheme: light) { :root { color-scheme: light; --bg:#f3f3f3; --panel:#ffffff; --hover:#ebebeb; --line:#dedede; --text:#141414; --muted:#565656; --accent:#141414; --on-accent:#ffffff; } }
  * { box-sizing: border-box; }
  body { margin:0; font:14px/1.45 system-ui,sans-serif; background:var(--bg); color:var(--text); }
  header { padding:16px 20px; border-bottom:1px solid var(--line); display:flex; gap:12px; align-items:center; flex-wrap:wrap; }
  h1 { margin:0; font-size:16px; font-weight:650; }
  .muted { color:var(--muted); font-size:12px; }
  main { display:grid; grid-template-columns: 280px 1fr; min-height: calc(100vh - 58px); }
  @media (max-width:800px){ main { grid-template-columns:1fr; } }
  aside, section { padding:14px 16px; }
  aside { border-right:1px solid var(--line); background:var(--panel); }
  button.root, button.item {
    display:block; width:100%; text-align:left; background:transparent; border:0;
    color:var(--text); padding:8px 10px; border-radius:8px; cursor:pointer;
  }
  button.root:hover, button.item:hover { background:var(--hover); }
  button.root.is-active, button.item.is-active { background:var(--accent); color:var(--on-accent); }
  button:focus-visible { outline:2px solid var(--text); outline-offset:-2px; }
  #crumb { margin-bottom:10px; color:var(--muted); font-size:12px; word-break:break-all; }
  #list { display:flex; flex-direction:column; gap:2px; max-height:70vh; overflow:auto; }
  #preview { min-height:240px; background:var(--panel); border:1px solid var(--line); border-radius:12px; padding:12px; display:flex; align-items:center; justify-content:center; }
  #preview img, #preview video { max-width:100%; max-height:70vh; border-radius:8px; }
  #preview audio { width:100%; }
  #preview iframe { width:100%; height:70vh; border:0; border-radius:8px; background:#111; }
  #preview pre { width:100%; max-height:70vh; overflow:auto; white-space:pre-wrap; margin:0; }
  #meta { margin-top:10px; color:var(--muted); font-size:12px; }
</style>
</head>
<body>
<header>
  <h1>Filink · Mídia do PC</h1>
  <span class="muted">http://127.0.0.1:${port}</span>
</header>
<main>
  <aside>
    <div class="muted" style="margin-bottom:8px">Pastas</div>
    <div id="roots"></div>
    <div id="crumb"></div>
    <div id="list"></div>
  </aside>
  <section>
    <div id="preview"><span class="muted">Selecione um arquivo</span></div>
    <div id="meta"></div>
  </section>
</main>
<script>
const base = location.origin;
let roots = [];
let current = '';

async function api(p) {
  const r = await fetch(base + p);
  return r.json();
}

function el(id){ return document.getElementById(id); }

async function loadRoots() {
  const data = await api('/api/roots');
  roots = data.roots || [];
  const box = el('roots');
  box.innerHTML = '';
  roots.forEach((r, i) => {
    const b = document.createElement('button');
    b.className = 'root' + (i===0?' is-active':'');
    b.textContent = r.label;
    b.onclick = () => {
      box.querySelectorAll('button').forEach(x => x.classList.remove('is-active'));
      b.classList.add('is-active');
      openDir(r.path);
    };
    box.appendChild(b);
  });
  if (roots[0]) openDir(roots[0].path);
}

async function openDir(dirPath) {
  current = dirPath;
  el('crumb').textContent = dirPath;
  const data = await api('/api/list?path=' + encodeURIComponent(dirPath));
  const box = el('list');
  box.innerHTML = '';
  if (!data.success) {
    box.textContent = data.message || 'Erro';
    return;
  }
  if (data.parent) {
    const up = document.createElement('button');
    up.className = 'item';
    up.textContent = '↑ Pasta acima';
    up.onclick = () => openDir(data.parent);
    box.appendChild(up);
  }
  (data.entries || []).forEach((e) => {
    const b = document.createElement('button');
    b.className = 'item';
    b.textContent = (e.isDir ? '📁 ' : '📄 ') + e.name;
    b.onclick = () => {
      if (e.isDir) openDir(e.path);
      else preview(e);
    };
    box.appendChild(b);
  });
}

function preview(e) {
  const url = base + '/media?path=' + encodeURIComponent(e.path);
  const box = el('preview');
  const meta = el('meta');
  meta.textContent = e.name + ' · ' + (e.kind || '') + ' · ' + Math.round((e.size||0)/1024) + ' KB';
  if (e.kind === 'image') box.innerHTML = '<img src="'+url+'" alt=""/>';
  else if (e.kind === 'video') box.innerHTML = '<video src="'+url+'" controls autoplay></video>';
  else if (e.kind === 'audio') box.innerHTML = '<audio src="'+url+'" controls autoplay></audio>';
  else if (e.kind === 'pdf') box.innerHTML = '<iframe src="'+url+'"></iframe>';
  else if (e.kind === 'text') {
    fetch(url).then(r=>r.text()).then(t => {
      box.innerHTML = '<pre></pre>';
      box.querySelector('pre').textContent = t.slice(0, 200000);
    });
  } else box.innerHTML = '<span class="muted">Tipo sem preview. <a href="'+url+'" download>Descarregar</a></span>';
}

loadRoots();
</script>
</body>
</html>`;
}

/**
 * @param {{ getRoots: () => Array<{id:string,label:string,path:string}> }} options
 */
function startMediaServer(options = {}) {
  const getRoots = typeof options.getRoots === 'function'
    ? options.getRoots
    : () => [];

  const server = http.createServer((req, res) => {
    if (!isTrustedRequest(req)) return sendJson(res, 403, { success: false, message: 'Origem não permitida.' });

    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/browse')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(browserHtml(MEDIA_PORT));
      }

      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, port: MEDIA_PORT });
      }

      if (req.method === 'GET' && url.pathname === '/api/roots') {
        const roots = (getRoots() || []).filter((r) => r && r.path && fs.existsSync(r.path));
        return sendJson(res, 200, { success: true, roots, port: MEDIA_PORT });
      }

      if (req.method === 'GET' && url.pathname === '/api/list') {
        const roots = getRoots() || [];
        const raw = url.searchParams.get('path') || '';
        const resolved = resolveUnderRoots(raw, roots);
        if (!resolved) return sendJson(res, 403, { success: false, message: 'Caminho não permitido.' });
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
          return sendJson(res, 400, { success: false, message: 'Pasta inválida.' });
        }
        const entries = listDir(resolved);
        const parentDir = path.dirname(resolved);
        const parentAllowed = resolveUnderRoots(parentDir, roots);
        // parent só se ainda dentro de alguma root e diferente da própria root “folha”
        let parent = null;
        if (parentAllowed && parentAllowed !== resolved) {
          const isRootExact = roots.some((r) => path.resolve(r.path) === resolved);
          if (!isRootExact) parent = parentAllowed;
        }
        return sendJson(res, 200, {
          success: true,
          path: resolved,
          parent,
          entries,
        });
      }

      if (req.method === 'GET' && url.pathname === '/media') {
        const roots = getRoots() || [];
        const raw = url.searchParams.get('path') || '';
        const resolved = resolveUnderRoots(raw, roots);
        if (!resolved) {
          res.writeHead(403);
          return res.end('Forbidden');
        }
        return sendFile(req, res, resolved);
      }

      sendJson(res, 404, { success: false, message: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || String(err) });
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? MEDIA_PORT, '127.0.0.1', () => {
      resolve({
        server,
        port: MEDIA_PORT,
        url: `http://127.0.0.1:${MEDIA_PORT}`,
        browseUrl: `http://127.0.0.1:${MEDIA_PORT}/`,
      });
    });
  });
}

module.exports = {
  startMediaServer,
  isTrustedRequest,
  resolveUnderRoots,
  listDir,
  sendFile,
};
