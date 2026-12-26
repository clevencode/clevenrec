const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const device = require('../device-paths');
const { startMediaServer, resolveUnderRoots } = require('../media-server');
const { startRemoteServer } = require('../remote-server');
const { installCrashGuard } = require('../crash-guard');
const { createTransferMeter, createArrivalCounter, parseRemoteSizes, formatBytes } = require('../transfer-meter');

test('caminhos do celular: só armazenamento, sem escapar com ..', () => {
  for (const ok of ['/sdcard', '/sdcard/', '/sdcard/Download/a b', '/storage/ABCD-1234/x', '/storage/emulated/0']) {
    assert.equal(device.isAllowedDevicePath(ok), true, ok);
  }
  for (const bad of ['/data', '/', '/sdcardx', '/sdcard/../data', '/storage/../system/x', '\\sdcard\\..\\data']) {
    assert.equal(device.isAllowedDevicePath(bad), false, bad);
  }
  assert.equal(device.isAllowedDevicePath('/sdcard/arquivo..txt'), true);
  assert.equal(device.shellQuote("/sdcard/d'água $(x)"), "'/sdcard/d'\\''água $(x)'");
});

test('ls: nomes com espaço, pastas, atalhos e linhas que não são itens', () => {
  const file = device.parseLsLine('-rw-rw---- 1 u0_a1 media_rw 1234 2026-12-26 11:31 meu  arquivo.pdf\r');
  assert.deepEqual([file.name, file.isDir, file.size], ['meu  arquivo.pdf', false, 1234]);
  assert.equal(new Date(file.modified).getHours(), 11);
  assert.equal(device.parseLsLine('drwxrws--- 2 a b 3452 2026-12-26 11:31 The first day (1)').isDir, true);
  assert.equal(device.parseLsLine('lrw-r--r-- 1 a b 21 2026-12-26 11:31 sd -> /storage/x').name, 'sd');
  for (const skip of ['total 328', '', 'drwxrws--- 2 a b 3452 2026-12-26 11:31 .', 'drwxrws--- 2 a b 3452 2026-12-26 11:31 ..']) {
    assert.equal(device.parseLsLine(skip), null, skip);
  }
});

function get(port, target, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ port, host: '127.0.0.1', path: target, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('servidores locais', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clevenrec-test-'));
  fs.writeFileSync(path.join(dir, 'nota.txt'), '0123456789');
  fs.writeFileSync(path.join(dir, 'a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const roots = [{ id: 'x', label: 'X', path: dir }];
  let started = 0;
  const media = (await startMediaServer({ getRoots: () => roots, port: 0 })).server;
  const remote = (await startRemoteServer({
    getPcRoots: () => roots,
    getStatus: () => ({ ok: true }),
    start: async () => { started += 1; return { success: true }; },
  }, 0)).server;
  t.after(() => {
    media.close();
    remote.close();
    fs.rmSync(dir, { recursive: true });
  });
  const file = `/media?path=${encodeURIComponent(path.join(dir, 'nota.txt'))}`;

  for (const [name, server, rootsPath] of [['mídia', media, '/api/roots'], ['remoto', remote, '/api/files/roots']]) {
    const { port } = server.address();
    await t.test(`${name}: a própria página lê; outro site não`, async () => {
      const own = await get(port, rootsPath, { Origin: `http://127.0.0.1:${port}` });
      assert.equal(own.status, 200);
      assert.equal(own.headers['access-control-allow-origin'], undefined);
      assert.equal((await get(port, rootsPath, { Host: `192.168.0.10:${port}` })).status, 200);
      for (const headers of [{ Origin: 'https://example.com' }, { Origin: 'null' }, { Host: 'example.com' }, { Host: '%%%' }]) {
        assert.equal((await get(port, rootsPath, headers)).status, 403, JSON.stringify(headers));
        assert.equal((await get(port, file, headers)).status, 403, JSON.stringify(headers));
      }
    });
    await t.test(`${name}: arquivos, trechos e pedidos malformados`, async () => {
      assert.equal((await get(port, file)).body, '0123456789');
      const part = await get(port, file, { Range: 'bytes=2-4' });
      assert.deepEqual([part.status, part.body], [206, '234']);
      assert.equal((await get(port, `/media?path=${encodeURIComponent(path.join(dir, 'a.svg'))}`)).headers['content-security-policy'], 'sandbox');
      assert.equal((await get(port, `/media?path=${encodeURIComponent(path.join(dir, '..', 'x'))}`)).status, 403);
      assert.equal((await get(port, '//')).status, 500);
      assert.equal((await get(port, rootsPath)).status, 200); // continua de pé
    });
  }

  await t.test('remoto: outro site não inicia gravação', async () => {
    const { port } = remote.address();
    assert.equal((await get(port, '/api/start', { Origin: 'https://example.com' }, 'POST')).status, 403);
    assert.equal(started, 0);
  });
  assert.equal(resolveUnderRoots(`${dir}-outra`, roots), null);
});

/** App e janela simulados: conta o que a pessoa veria. */
function crashScene(t, { visible = true, answer = 2 } = {}) {
  const { EventEmitter } = require('events');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'error', () => {});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'filink-falha-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const seen = { notices: [], dialogs: [], reloads: 0, relaunch: 0, exit: null, visible };
  const app = Object.assign(new EventEmitter(), {
    getPath: () => dir, whenReady: async () => {}, relaunch: () => { seen.relaunch += 1; }, exit: (code) => { seen.exit = code; },
  });
  const contents = Object.assign(new EventEmitter(), {
    isCrashed: () => false, send: (_channel, data) => seen.notices.push(data), reload: () => { seen.reloads += 1; contents.emit('did-finish-load'); },
  });
  const win = { isDestroyed: () => false, isVisible: () => seen.visible, webContents: contents };
  const proc = new EventEmitter();
  installCrashGuard({ app, proc, shell: { openPath: async () => '' }, getWindow: () => win, dialog: { showMessageBox: async (o) => { seen.dialogs.push(o.message); return { response: answer }; } } });
  const settle = () => new Promise((resolve) => { setImmediate(() => setImmediate(resolve)); });
  return { seen, app, contents, proc, settle, log: () => fs.readFileSync(path.join(dir, 'filink-erros.log'), 'utf8') };
}

test('falha com o app aberto: aviso na tela e detalhe no registro, sem janela', async (t) => {
  const s = crashScene(t);
  s.proc.emit('uncaughtException', new Error('EPERM teste'));
  s.proc.emit('unhandledRejection', new Error('rede teste'));
  await s.settle();
  assert.equal(s.seen.notices.length, 1);
  assert.deepEqual(s.seen.dialogs, []);
  assert.match(s.log(), /EPERM teste[^]*rede teste/);
});

test('falha ao abrir: só pergunta se a janela não aparecer, e deixa tentar de novo', async (t) => {
  const recovered = crashScene(t, { visible: false });
  recovered.proc.emit('uncaughtException', new Error('x'));
  recovered.seen.visible = true;
  t.mock.timers.tick(5000);
  await recovered.settle();
  assert.deepEqual([recovered.seen.dialogs.length, recovered.seen.notices.length], [0, 1]);
  t.mock.timers.reset();
  t.mock.restoreAll();
  const stuck = crashScene(t, { visible: false, answer: 0 });
  stuck.proc.emit('uncaughtException', new Error('x'));
  stuck.proc.emit('uncaughtException', new Error('y'));
  t.mock.timers.tick(5000);
  await stuck.settle();
  assert.deepEqual([stuck.seen.dialogs, stuck.seen.relaunch, stuck.seen.exit], [['O Filink não conseguiu abrir'], 1, 0]);
});

test('tela que cai: volta sozinha até 2 vezes, depois pergunta', async (t) => {
  const s = crashScene(t);
  for (const reloads of [1, 2, 2]) {
    s.app.emit('render-process-gone', {}, s.contents, { reason: 'crashed', exitCode: 1 });
    await s.settle();
    assert.equal(s.seen.reloads, reloads);
  }
  assert.deepEqual([s.seen.notices.length, s.seen.dialogs.length], [2, 1]);
  assert.equal(s.seen.notices[0].reloaded, true);
});

test('tempo do download: acompanha a velocidade recente e nunca passa do total', () => {
  let clock = 0;
  const meter = createTransferMeter(1000e6, () => clock);
  clock = 1000;
  assert.equal(meter.update(40e6).measuring, true, 'sem palpite no primeiro segundo');
  let p;
  for (clock = 2000; clock <= 10000; clock += 1000) p = meter.update(40e6 * (clock / 1000));
  assert.equal(p.percent, 40);
  assert.ok(Math.abs(p.etaSec - 15) < 0.1, `40 MB/s com 600 MB pela frente: ${p.etaSec}`);
  for (let i = 1; i <= 20; i += 1) { clock += 1000; p = meter.update(400e6 + 10e6 * i); }
  assert.ok(Math.abs(p.etaSec - 40) < 1, `caiu para 10 MB/s: ${p.etaSec}`);
  for (let i = 0; i < 15; i += 1) { clock += 1000; p = meter.update(600e6); }
  assert.equal(p.speed, 0);
  assert.equal(p.etaSec, null, 'parado não inventa tempo');
  p = meter.update(5000e6);
  assert.equal(p.bytes, 1000e6);
  assert.equal(p.percent, 99, '100% só quando o adb confirma');
});

test('download: conta só o que chegou agora, em arquivo solto e em pasta', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'filink-meter-'));
  try {
    const items = ['/sdcard/a b.mp4', '/sdcard/Pasta'];
    const sizes = parseRemoteSizes(
      '100|/sdcard/a b.mp4\r\n50|/sdcard/Pasta/x|1.mp4\n30|/sdcard/Pasta/sub/y.mp4\nfind: erro\n9|/sdcard/Pasta2/z\n',
      items,
    );
    assert.deepEqual(sizes.get(items[0]), [{ size: 100, rel: '' }]);
    assert.deepEqual(sizes.get(items[1]).map((f) => f.rel), ['x|1.mp4', 'sub/y.mp4']);

    const target = path.join(dir, 'a b.mp4');
    fs.writeFileSync(target, Buffer.alloc(100));
    const old = new Date(Date.now() - 60000);
    fs.utimesSync(target, old, old);
    const file = createArrivalCounter(sizes.get(items[0]), target, Date.now());
    assert.equal(await file(), 0, 'versão antiga que será substituída não conta');
    fs.writeFileSync(target, Buffer.alloc(40));
    assert.equal(await file(), 40);
    fs.writeFileSync(target, Buffer.alloc(100));
    assert.equal(await file(), 100);

    const folder = createArrivalCounter([{ size: 50, rel: 'x' }, { size: 30, rel: 'sub/y' }], path.join(dir, 'P'), Date.now());
    assert.equal(await folder(), 0);
    fs.mkdirSync(path.join(dir, 'P', 'sub'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'P', 'x'), Buffer.alloc(50));
    fs.writeFileSync(path.join(dir, 'P', 'sub', 'y'), Buffer.alloc(10));
    assert.equal(await folder(), 60);
    assert.equal(await folder(), 60, 'arquivo terminado não é somado duas vezes');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(formatBytes(15.23 * 1024 ** 3), '15,2 GB');
  assert.equal(formatBytes(36e6), '34 MB');
});
