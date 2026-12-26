const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const device = require('../device-paths');
const { startMediaServer, resolveUnderRoots } = require('../media-server');
const { startRemoteServer } = require('../remote-server');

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
