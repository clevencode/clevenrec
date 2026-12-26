const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const http = require('http');
const path = require('path');
const { startMediaServer } = require('../../media-server');

const root = path.join(__dirname, '..', '..');
// Pasta criada e apagada por tests/run.js: aqui dentro o Chromium ainda a tem aberta.
app.setPath('userData', process.env.CLEVENREC_TEST_DATA);
// Um erro vai para o terminal; nunca abre uma janela na tela de quem está a trabalhar.
process.on('uncaughtException', (err) => {
  console.error(err);
  app.exit(1);
});
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function run() {
  const errors = [];
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    show: false,
    webPreferences: { offscreen: true, contextIsolation: false, sandbox: false, preload: path.join(__dirname, 'preload.js') },
  });
  win.webContents.on('console-message', (_event, level, message) => { if (level >= 3) errors.push(message); });
  const js = (code) => win.webContents.executeJavaScript(code);
  const until = async (code, label) => {
    for (let i = 0; i < 60; i += 1) {
      if (await js(code)) return;
      await wait(100);
    }
    assert.fail(`não aconteceu: ${label}`);
  };
  const step = async (name, fn) => { await fn(); console.log(`ok - ${name}`); };
  const load = async () => {
    await win.loadFile(path.join(root, 'index.html'));
    await js("showView('files')");
    await until("transferRows().length === phone.files.length && filesPhoneReady", 'lista do celular');
  };
  await load();

  await step('abre em Download, com o caminho real', async () => {
    assert.equal(await js('transferCrumb.textContent'), 'Armazenamento interno›Download');
  });
  await step('filtro único: conta, filtra e volta a mostrar tudo', async () => {
    await js("transferTypeTrigger.click(); [...document.querySelectorAll('.phy-select-menu.is-visible button')].find((b) => b.textContent === 'Documentos (1)').click()");
    assert.deepEqual(await js('transferRows().map((r) => r.dataset.name)'), ['nota.pdf']);
    await js("[...document.querySelectorAll('.details-pick')].find((b) => b.textContent.includes('foto.png')).click()");
    assert.equal(await js('transferSelected.name + transferRows().length'), 'foto.png4');
  });
  await step('arquivo novo no celular aparece; seleção e prévia ficam', async () => {
    await js("window.token0 = transferPreviewToken; phone.files.push({ name: 'novo.txt', isDir: false, size: 5, modified: Date.now() }); syncOpenFolder()");
    await until('transferRows().length === 5', 'arquivo novo');
    assert.equal(await js('transferSelected.name + (token0 === transferPreviewToken)'), 'foto.pngtrue');
    await js('window.row0 = transferRows()[0]');
    await js('syncOpenFolder()');
    assert.equal(await js('row0 === transferRows()[0]'), true);
  });
  // Contrato: filtrar é escolha de momento e nunca esconde o que o celular acabou de mudar.
  await step('o filtro antigo em pílulas não volta; a pasta abre com tudo à vista', async () => {
    assert.equal(await js("document.querySelectorAll('#transferCats, .transfer-cats, button[data-cat]').length"), 0);
    assert.equal(await js("document.querySelectorAll('#transferPanel select').length"), 1);
    assert.equal(await js('transferCategory'), 'all');
    assert.equal(await js('transferRows().length === phone.files.length'), true);
  });
  for (const mode of ['list', 'grid']) {
    await step(`filtro ativo não para a sincronia automática (${mode})`, async () => {
      const before = await js('JSON.stringify(phone.files)');
      await js(`setFilesView('${mode}'); transferType.value = 'docs'; transferType.dispatchEvent(new Event('change'))`);
      const docs = await js('transferRows().length');
      // Sem chamar a sincronia: quem tem de perceber é o relógio da app.
      await js("phone.files.push({ name: 'chegou.pdf', isDir: false, size: 7, modified: Date.now() }, { name: 'chegou.jpg', isDir: false, size: 8, modified: Date.now() }); 1");
      await until(`transferRows().length === ${docs + 1}`, 'documento novo na lista filtrada');
      assert.equal(await js("transferRows().some((r) => r.dataset.name === 'chegou.pdf')"), true);
      assert.match(await js("[...transferType.options].find((o) => o.value === 'images').text"), /\(2\)/);
      assert.match(await js('transferHint.textContent'), /1 item novo .*filtro/); // a foto escondida é anunciada
      await js("transferType.value = 'all'; transferType.dispatchEvent(new Event('change'))");
      assert.equal(await js('transferRows().length === phone.files.length'), true);
      await js(`phone.files = ${before}; syncOpenFolder()`);
      await until('transferRows().length === phone.files.length', 'remoção no celular');
    });
  }
  await step('apagar no celular some da lista filtrada, e a busca também não para a sincronia', async () => {
    const before = await js('JSON.stringify(phone.files)');
    await js("setFilesView('list'); transferType.value = 'images'; transferType.dispatchEvent(new Event('change')); phone.files = phone.files.filter((f) => f.name !== 'foto.png'); syncOpenFolder()");
    await until("!transferRows().length && transferList.textContent.includes('Limpar filtros')", 'foto apagada');
    await js("[...transferList.querySelectorAll('button')].find((b) => b.textContent === 'Limpar filtros').click()");
    assert.equal(await js('transferRows().length === phone.files.length'), true);
    await js("transferSearch.value = 'nov'; transferSearch.dispatchEvent(new Event('input')); phone.files.push({ name: 'novela.txt', isDir: false, size: 1, modified: 2 }); syncOpenFolder()");
    await until("transferRows().some((r) => r.dataset.name === 'novela.txt')", 'arquivo novo na busca');
    await js(`resetTransferFilters(); phone.files = ${before}; syncOpenFolder()`);
    await until('transferRows().length === phone.files.length', 'estado inicial');
  });
  await step('o filtro não acompanha outra pasta, outra origem nem a próxima abertura', async () => {
    const filterDocs = () => js("transferType.value = 'docs'; transferType.dispatchEvent(new Event('change')); transferCategory");
    const everything = () => until("transferCategory === 'all' && transferType.value === 'all' && !transferBusy && transferRows().length === phone.files.length", 'tudo à vista');
    assert.equal(await filterDocs(), 'docs');
    await js("navigateTransfer('/sdcard/Download/Outra')");
    await until("transferCurrentPath.endsWith('Outra')", 'outra pasta');
    await everything();
    await filterDocs();
    await js("switchFilesSource('pc').then(() => switchFilesSource('phone'))");
    await everything();
    await js("navigateTransfer('/sdcard/Download')");
    await until("transferCurrentPath === '/sdcard/Download'", 'voltar');
    await filterDocs();
    await load();
    await everything();
    await js("transferRows().find((r) => r.dataset.name === 'foto.png').click()");
  });
  await step('pasta apagada no celular leva à de cima', async () => {
    await js("navigateTransfer('/sdcard/Download/Viagem')");
    await until("transferCurrentPath.endsWith('Viagem') && !transferBusy", 'entrar na pasta');
    await js("phone.missing = 'Viagem'; syncOpenFolder()");
    await until("transferCurrentPath === '/sdcard/Download' && /não existe mais/.test(transferHint.textContent)", 'subir');
  });
  await step('durante a gravação, captura travada e filtro livre', async () => {
    await js('setControlsEnabled(false)');
    assert.equal(await js('transferTypeTrigger.disabled'), false);
    assert.equal(await js("[...document.querySelectorAll('#view-session .phy-select-trigger')].every((b) => b.disabled)"), true);
    await js('setControlsEnabled(true)');
  });
  await step('grade: miniaturas só do que está à vista, setas em duas direções, e lembra a escolha', async () => {
    const before = await js('JSON.stringify(phone.files)');
    await js(`phone.files = Array.from({ length: 400 }, (_, i) => ({ name: \`f\${String(i).padStart(3, '0')}\${i === 1 ? 'quebrada' : ''}.png\`, isDir: false, size: 9, modified: 1 })); syncOpenFolder()`);
    await until('transferRows().length === 400', '400 fotos');
    assert.equal(await js('phone.thumbs.length'), 0); // em lista não copia nada
    await js('setTransferBusy(true); document.querySelector("[data-mode=grid]").click()');
    await wait(300);
    assert.equal(await js('phone.thumbs.length'), 0); // nem durante uma transferência
    await js('setTransferBusy(false)');
    await until("transferRows()[0].querySelector('img')?.naturalWidth > 0 && !thumbsLoading && !thumbQueue.size", 'miniaturas');
    assert.deepEqual(await js("(() => { const li = transferRows()[0]; return [li.offsetHeight, li.querySelector('.xfer-icon').offsetHeight, li.scrollHeight <= li.clientHeight]; })()"), [162, 92, true]);
    const copied = await js('phone.thumbs.length');
    assert.ok(copied > 5 && copied < 80, `${copied} copiadas`);
    assert.equal(await js("!!transferRows()[1].querySelector('.xfer-icon svg')"), true); // imagem inválida fica com o ícone
    const columns = await js("getComputedStyle(transferList).gridTemplateColumns.split(' ').length");
    assert.ok(columns > 2);
    const press = (key) => js(`transferList.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', bubbles: true })); transferRows().findIndex((r) => r.dataset.path === transferFocusPath)`);
    await js('pickTransferRow(transferRows()[0])');
    assert.deepEqual([await press('ArrowRight'), await press('ArrowDown'), await press('ArrowLeft'), await press('ArrowUp'), await press('ArrowUp')], [1, columns + 1, columns, 0, 0]);
    await js("phone.files.push({ name: 'z.png', isDir: false, size: 1, modified: 1 }); syncOpenFolder()");
    await until("transferRows().length === 401 && !!transferRows()[0].querySelector('img')", 'miniatura do cache');
    assert.equal(await js("phone.thumbs.filter((n) => n === 'f000.png').length"), 1);
    await load();
    assert.equal(await js('transferList.dataset.view'), 'grid');
    await js(`document.querySelector("[data-mode=list]").click(); phone.files = ${before}; syncOpenFolder()`);
    await until('transferRows().length === phone.files.length', 'volta à lista');
  });
  await step('pasta com 3000 itens continua ágil', async () => {
    await js("phone.files = Array.from({ length: 3000 }, (_, i) => ({ name: `item ${i}.txt`, isDir: false, size: i, modified: 1 }))");
    const ms = await js("(async () => { const t = performance.now(); await syncOpenFolder(); return performance.now() - t; })()");
    assert.equal(await js('transferRows().length'), 3000);
    assert.ok(ms < 1500, `${Math.round(ms)} ms`);
    console.log(`     ${Math.round(ms)} ms`);
  });
  await step('pasta vazia e preferências corrompidas não quebram', async () => {
    await js("phone.files = []; syncOpenFolder()");
    await until("transferList.textContent.includes('Pasta vazia')", 'mensagem de vazio');
    await js("setFilesView('grid')");
    assert.equal(await js("(() => { const e = document.querySelector('.transfer-empty'); return e.scrollHeight <= e.clientHeight && e.offsetWidth > 200; })()"), true);
    await js("setFilesView('list')");
    await js("localStorage.setItem('clevenrec.files.sort', '{x'); localStorage.setItem('clevenrec.lastView', 'nada'); 1");
    await load();
  });
  await step('sem sobra de largura de 420 a 1920', async () => {
    for (const mode of ['list', 'grid']) for (const [w, h] of [[1920, 1000], [860, 700], [420, 700]]) {
      win.setSize(w, h);
      await js(`setFilesView('${mode}')`);
      await wait(150);
      assert.equal(await js("(() => { const t = document.querySelector('.files-tools').getBoundingClientRect(); return [...document.querySelectorAll('.files-tools > *')].every((n) => n.getBoundingClientRect().left >= t.left - 1 && n.getBoundingClientRect().right <= t.right + 1); })()"), true, `barra em ${w}`);
      for (const id of ['transferPreview', 'transferPanel', 'transferCrumb']) {
        assert.equal(await js(`${id}.scrollWidth <= ${id}.clientWidth`), true, `${id} em ${w}`);
      }
      assert.equal(await js("(() => { const b = document.querySelector('.transfer-body'); return b.scrollWidth <= b.clientWidth; })()"), true, `corpo em ${w}`);
    }
  });
  assert.deepEqual(errors, [], 'erros na página');
  await step('a app mostra mídia do PC; um site aberto no navegador não a lê', async () => {
    const { server } = await startMediaServer({ getRoots: () => [{ path: path.join(root, 'public') }], port: 0 });
    const url = `http://127.0.0.1:${server.address().port}/media?path=${encodeURIComponent(path.join(root, 'public', 'icon.png'))}`;
    assert.equal(await js(`new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = ${JSON.stringify(url)}; })`), true);
    const site = http.createServer((_req, res) => res.end('<title>site</title>'));
    await new Promise((ok) => { site.listen(0, '127.0.0.1', ok); });
    const visitor = new BrowserWindow({ show: false });
    await visitor.loadURL(`http://127.0.0.1:${site.address().port}/`);
    const tried = await visitor.webContents.executeJavaScript(`fetch(${JSON.stringify(url)}).then((r) => r.status, () => 'bloqueado')`);
    assert.equal(tried, 'bloqueado');
    visitor.destroy();
    site.close();
    server.close();
  });
}

app.whenReady().then(run).then(() => app.exit(0), (err) => {
  console.error(err);
  app.exit(1);
});
