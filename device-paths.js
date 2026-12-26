/** Caminhos do celular e leitura do `ls`: funções puras, cobertas por tests/unit.test.js. */

function normalizeDevicePath(input) {
  const raw = String(input || '').trim().replace(/\\/g, '/');
  if (!raw) return '/sdcard/Download';
  let cleaned = raw.replace(/\/+/g, '/');
  if (!cleaned.startsWith('/')) cleaned = `/${cleaned}`;
  if (cleaned.length > 1 && cleaned.endsWith('/')) cleaned = cleaned.slice(0, -1);
  return cleaned;
}

function isAllowedDevicePath(devicePath) {
  const p = normalizeDevicePath(devicePath).toLowerCase();
  if (p.split('/').includes('..')) return false; // “/sdcard/../data” sairia da área permitida
  return (
    p === '/sdcard'
    || p.startsWith('/sdcard/')
    || p === '/storage/emulated/0'
    || p.startsWith('/storage/emulated/0/')
    || p.startsWith('/storage/')
  );
}

function parentDevicePath(devicePath) {
  const p = normalizeDevicePath(devicePath);
  if (p === '/' || p === '/sdcard' || p === '/storage/emulated/0') return p;
  const idx = p.lastIndexOf('/');
  if (idx <= 0) return '/';
  return p.slice(0, idx) || '/';
}

/** O adb junta os argumentos numa linha de shell: sem aspas, uma pasta com espaço vira dois caminhos. */
function shellQuote(value) {
  return `'${String(value).replace(/'/g, "'\\''")}'`;
}

function parseLsLine(line) {
  const long = /^(\S+)\s+\d+\s+\S+\s+\S+\s+(\d+)\s+(\d{4}-\d\d-\d\d)\s+(\d\d:\d\d)\s(.+)$/
    .exec(String(line || '').replace(/\r$/, ''));
  if (long) {
    const [, mode, size, date, time, rawName] = long;
    const name = (mode.startsWith('l') ? rawName.split(' -> ')[0] : rawName).replace(/\/$/, '');
    if (name === '.' || name === '..') return null;
    return {
      name,
      isDir: mode.startsWith('d') || (mode.startsWith('l') && rawName.endsWith('/')),
      size: Number(size),
      modified: new Date(`${date}T${time}`).getTime() || null,
    };
  }
  const trimmed = String(line || '').trim();
  if (!trimmed || trimmed.startsWith('total ')) return null;
  // long listing: drwxrwx--- 2 ... name
  const parts = trimmed.split(/\s+/);
  if (parts.length < 8) {
    // plain name fallback
    const name = trimmed.replace(/\/$/, '');
    if (!name || name === '.' || name === '..') return null;
    return { name, isDir: trimmed.endsWith('/'), size: null, raw: trimmed };
  }
  const mode = parts[0];
  // Symlink (l): só trata como pasta se o listing marcar com /
  const isDir = mode.startsWith('d') || (mode.startsWith('l') && trimmed.endsWith('/'));
  const size = /^\d+$/.test(parts[4]) ? Number(parts[4]) : null;
  // date/time then name — name may contain spaces (index 7+)
  let name = parts.slice(7).join(' ');
  // some ls put year/time differently; if name empty, take last token
  if (!name) name = parts[parts.length - 1];
  name = name.replace(/\/$/, '');
  if (!name || name === '.' || name === '..') return null;
  return { name, isDir, size, raw: trimmed };
}

module.exports = {
  normalizeDevicePath,
  isAllowedDevicePath,
  parentDevicePath,
  shellQuote,
  parseLsLine,
};
