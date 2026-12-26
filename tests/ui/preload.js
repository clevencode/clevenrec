// Celular simulado: nada aqui toca em adb, OBS ou arquivos reais.
const icon = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'public', 'icon.png'));
const now = Date.now();
const day = 864e5;
const base = [
  { name: 'Câmera', isDir: true, size: 4096, modified: now - day },
  { name: 'aula.mp4', isDir: false, size: 88e6, modified: now - day * 3 },
  { name: 'foto.png', isDir: false, size: 2e6, modified: now - day * 2 },
  { name: 'nota.pdf', isDir: false, size: 3e5, modified: now },
];
window.phone = { on: {}, api: null, files: [...base], missing: '', lists: 0, thumbs: [] };
const impl = {
  transferDevices: async () => ({ success: true, serial: 'T', devices: [{ serial: 'T' }] }),
  transferRoots: async () => ({ success: true, roots: [{ id: 'internal', path: '/sdcard' }] }),
  transferList: async ({ path }) => {
    window.phone.lists += 1;
    if (window.phone.missing && path.endsWith(window.phone.missing)) {
      return { success: false, serial: 'T', message: `ls: ${path}/: No such file or directory` };
    }
    return { success: true, serial: 'T', path, entries: window.phone.files.map((f) => ({ ...f })) };
  },
  transferPreview: async () => ({ success: false, unsupported: true }),
  fileThumb: async ({ path }) => {
    window.phone.thumbs.push(path.split('/').pop());
    return path.includes('quebrada') ? { success: true, mime: 'image/png', bytes: new Uint8Array(9) } : { success: true, mime: 'image/png', bytes: icon };
  },
  pcRoots: async () => ({ success: true, roots: [{ id: 'd', label: 'Downloads', path: 'C:\\U\\Downloads' }] }),
  pcList: async ({ path }) => ({ success: true, path, entries: [] }),
};
window.phone.api = impl;
window.api = new Proxy({}, {
  get: (_, key) => (key.startsWith('on') ? (cb) => { window.phone.on[key] = cb; } : async (...args) => (impl[key] ? impl[key](...args) : { success: false })),
});
