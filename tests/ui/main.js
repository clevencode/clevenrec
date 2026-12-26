const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const http = require('http');
const path = require('path');
const { startMediaServer } = require('../../media-server');

const root = path.join(__dirname, '..', '..');
// Pasta criada e apagada por tests/run.js: aqui dentro o Chromium ainda a tem aberta.
app.setPath('userData', process.env.CLEVENREC_TEST_DATA);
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

  await step('o nome da app é Filink em toda tela', async () => {
    assert.equal(await js("document.title + '|' + document.querySelector('.brand-name').textContent"), 'Filink|Filink');
    for (const file of ['index.html', 'mobile.html', 'splash.html', 'main.js', 'media-server.js']) {
      assert.equal(require('fs').readFileSync(path.join(__dirname, '..', '..', file), 'utf8').includes('ClevenRec'), false, file);
    }
  });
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
    assert.equal(await js("document.querySelectorAll('#view-session .choice .mode-btn').length === 16 && [...document.querySelectorAll('#view-session .mode-btn')].every((b) => b.disabled)"), true);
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
  await step('captura: opções à vista, um clique escolhe, e vão para a gravação', async () => {
    await js("showView('session')");
    assert.equal(await js("document.querySelectorAll('#view-session select, #view-session .phy-select').length"), 0);
    const chosen = () => js('[bitrate, maxFps, maxSize, format].map((g) => g.value).join()');
    assert.equal(await chosen(), '6000K,30,0,mkv');
    await js("for (const [id, v] of [['bitrate', '2000K'], ['maxFps', '60'], ['maxSize', '1080'], ['format', 'mp4']]) document.querySelector(`#${id} [data-value='${v}']`).click()");
    assert.equal(await chosen(), '2000K,60,1080,mp4');
    assert.equal(await js("(() => { const s = getSettings(); return [s.bitrate, s.maxFps, s.maxSize, s.format].join(); })()"), '2000K,60,1080,mp4');
    assert.equal(await js("document.querySelectorAll('#view-session .choice [aria-checked=true]').length"), 4);
    await js("bitrate.value = 'inexistente'");
    assert.equal(await js('bitrate.value'), '2000K');
    await js("bitrate.querySelector('.active').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))");
    assert.equal(await js("bitrate.value + ' ' + document.activeElement.dataset.value + ' ' + bitrateHint.textContent"), '4000K 4000K Padrão.');
    await js('modeRecord.click()');
    for (const width of [1920, 860, 420]) {
      win.setSize(width, 800);
      await wait(150);
      assert.equal(await js("[...document.querySelectorAll('#view-session .mode-btn')].every((b) => b.scrollWidth <= b.clientWidth)"), true, `texto cortado em ${width}`);
    }
    win.setSize(1280, 820);
    await js("showView('files')");
  });
  await step('conexão que falha destrava a tela, e não dá para iniciar no meio dela', async () => {
    await js("showView('session'); phone.api.activateConnection = () => new Promise((_, reject) => { phone.fail = reject; }); connUsb.click()");
    assert.equal(await js('btnStart.disabled && modeRecord.disabled'), true);
    await js("phone.fail(new Error(\"Error invoking remote method 'activate-connection': Error: adb caiu\"))");
    await until('!modeRecord.disabled && !btnStart.disabled', 'destravar');
    assert.equal(await js('connStatus.textContent'), 'adb caiu');
  });
  await step('início que falha destrava a tela; enquanto inicia, o modo não muda', async () => {
    await js("modeRecord.click(); phone.api.startRecording = () => new Promise((_, reject) => { phone.fail = reject; }); btnStart.click()");
    assert.equal(await js("modeCapture.disabled && (modeCapture.click(), mode) === 'record'"), true);
    await js("phone.fail(new Error('sem scrcpy'))");
    await until("!modeCapture.disabled && !btnStart.disabled && btnStartLabel.textContent === 'Iniciar gravação'", 'destravar');
    assert.equal(await js('noticeTitle.textContent'), 'sem scrcpy');
  });
  await step('sessão que cai: o motivo continua à vista junto do arquivo salvo', async () => {
    const saved = "phone.on.onRecordingStopped({ videoPath: 'C:\\\\v.mkv', message: 'ok' })";
    await js("phone.api.startRecording = async () => ({ success: true }); btnStart.click()");
    await until("btnStop.offsetParent !== null", 'gravando');
    assert.equal(await js("btnPause.textContent.includes('F8') && btnStop.textContent.includes('F9')"), true);
    await js(`phone.on.onRecordingError('Cabo desconectado'); ${saved}`);
    assert.match(await js("noticeTitle.textContent + '|' + noticeText.textContent"), /interrompida.*\|Cabo desconectado\n.*v\.mkv/);
    // A sessão seguinte começa limpa.
    await js('btnStart.click()');
    await until('btnStop.offsetParent !== null', 'gravando de novo');
    await js("phone.api.stopRecording = () => Promise.reject(new Error('adb caiu')); btnStop.click()");
    await until("!btnStop.disabled && noticeTitle.textContent === 'adb caiu'", 'encerrar pode ser tentado de novo');
    assert.equal(await js("btnStop.textContent.includes('Encerrar') && isActive"), true);
    await js(saved);
    assert.equal(await js('noticeTitle.textContent'), 'Gravação salva');
    await js('hideNotice()');
  });
  await step('nenhuma tela rola para o lado em janela estreita', async () => {
    win.setSize(420, 800);
    for (const name of ['session', 'files', 'remote', 'updates']) {
      await js(`showView('${name}')`);
      await wait(120);
      assert.equal(await js('(() => { const v = Object.values(VIEWS).find((x) => !x.hidden); return v.scrollWidth <= v.clientWidth; })()'), true, name);
    }
    win.setSize(1280, 820);
    await js("showView('files')");
  });
  await step('cada estado da sessão tem o seu ícone', async () => {
    const icons = () => js("['statusIcon', 'btnStartIcon', 'btnPauseIcon', 'btnStopIcon'].map((id) => document.querySelector('#' + id + ' use').getAttribute('href').slice(6)).join()");
    await js("showView('session'); modeCapture.click()");
    assert.equal(await icons(), 'ready,mirror,pause,stop');
    await js('modeRecord.click()');
    assert.equal(await icons(), 'ready,record,pause,stop');
    await js("phone.api.startRecording = () => new Promise((resolve) => { phone.go = resolve; }); btnStart.click()");
    assert.equal(await icons(), 'busy,busy,pause,stop');
    await js('phone.go({ success: true })');
    await until('btnStop.offsetParent !== null', 'gravando');
    assert.equal(await icons(), 'record,record,pause,stop');
    await js('phone.on.onRecordingPaused({})');
    assert.equal(await icons(), 'pause,record,resume,stop');
    await js('phone.on.onRecordingResumed({}); phone.on.onRecordingFinalize({})');
    assert.equal(await icons(), 'busy,record,pause,busy');
    assert.equal(await js('btnStopLabel.textContent'), 'Encerrando…');
    await js("phone.on.onRecordingStopped({ message: 'ok' })");
    assert.equal(await icons(), 'ready,record,pause,stop');
    // Encerrada pelo celular: a próxima sessão não herda o texto "Encerrando…".
    await js('phone.on.onRecordingStarted({ mode: "capture" })');
    assert.equal(await icons(), 'mirror,mirror,pause,stop');
    assert.equal(await js('btnStopLabel.textContent'), 'Encerrar');
    assert.equal(await js("[...document.querySelectorAll('.state-icon use')].every((u) => document.querySelector(u.getAttribute('href')))"), true);
    await js("phone.on.onRecordingStopped({ message: 'ok' }); hideNotice(); showView('files')");
  });
  await step('menu e conteúdo vão até o rodapé, com e sem aviso, em todo tamanho', async () => {
    const edges = () => js(`(() => {
      const box = (el) => el.getBoundingClientRect();
      const bar = box(document.querySelector('.session-bar'));
      const floor = notice.hidden ? bar.top : box(notice).top;
      const view = Object.values(VIEWS).find((v) => !v.hidden);
      return [box(document.querySelector('.nav')).bottom, box(view).bottom].map((y) => Math.round(floor - y)).concat(Math.round(innerHeight - bar.bottom)).join();
    })()`);
    for (const [width, height] of [[1920, 1000], [1280, 720], [860, 700], [420, 800]]) {
      win.setSize(width, height);
      for (const name of ['session', 'files', 'remote', 'updates']) {
        await js(`hideNotice(); showView('${name}')`);
        await wait(80);
        assert.equal(await edges(), '0,0,0', `${name} em ${width}x${height}`);
      }
      await js("showNotice({ title: 'Aviso' })");
      assert.equal(await edges(), '0,0,0', `aviso em ${width}x${height}`);
    }
    win.setSize(1280, 820);
    await js("hideNotice(); transferDevice.textContent = 'Sincronizado · ABC123DEF456GHI789'; showView('files')");
    await wait(80);
    assert.equal(await js('transferDevice.offsetHeight < 24 && transferDevice.scrollWidth <= transferDevice.clientWidth'), true);
  });
  await step('monocromático: nenhuma cor com matiz, e nada de desfoque', async () => {
    for (const file of ['index.html', 'mobile.html', 'splash.html', 'media-server.js']) {
      const css = require('fs').readFileSync(path.join(root, file), 'utf8').match(/<style>[^]*?<\/style>/)[0];
      const tinted = [...css.matchAll(/(?:#|%23)([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map((m) => m[1]).filter((hex) => {
        const parts = hex.length === 3 ? [...hex] : hex.match(/../g);
        return new Set(parts.map((p) => p.toLowerCase())).size > 1;
      });
      assert.deepEqual(tinted, [], file);
      assert.equal(/backdrop-filter|feTurbulence/.test(css), false, file);
    }
  });
  await step('selecionar mexe só nas linhas que mudaram; a dica aparece com o mouse', async () => {
    assert.equal(await js("(async () => { const rows = transferRows(); rows[1].click(); let n = 0; const seen = new Set(); const o = new MutationObserver((l) => l.forEach((m) => { if (m.target.matches('li')) seen.add(m.target); })); o.observe(transferList, { attributes: true, subtree: true }); rows[2].click(); await 0; o.disconnect(); n = seen.size; rows[2].dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); return n + '|' + rows[2].getAttribute('aria-selected') + rows[1].getAttribute('aria-selected') + '|' + rows[2].title.split('\\n')[0]; })()"), `2|truefalse|${await js('transferSelected.name')}`);
  });
  await step('texto legível nos dois temas (4,5:1)', async () => {
    const { nativeTheme } = require('electron');
    for (const theme of ['light', 'dark']) {
      nativeTheme.themeSource = theme;
      await until(`matchMedia('(prefers-color-scheme: ${theme})').matches`, theme);
      const low = await js(`(() => {
        const probe = document.body.appendChild(document.createElement('i'));
        const rgba = (name) => { probe.style.color = ''; probe.style.color = \`var(\${name})\`; return getComputedStyle(probe).color.match(/[\\d.]+/g).map(Number); };
        const lum = (c) => [0.2126, 0.7152, 0.0722].reduce((s, k, i) => { const v = c[i] / 255; return s + k * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
        const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        const bad = [];
        const grounds = Object.fromEntries(['--bg', '--surface', '--raised', '--pressed', '--well'].map((name) => [name, rgba(name)]));
        for (const [name, ground] of Object.entries(grounds)) for (const ink of ['--text', '--muted']) { const v = ratio(rgba(ink), ground); if (v < 4.5) bad.push(\`\${ink} em \${name}: \${v.toFixed(2)}\`); }
        if (ratio(rgba('--on-accent-muted'), rgba('--accent')) < 4.5) bad.push('data do item selecionado');
        for (const fill of ['--accent', '--accent-low', '--accent-press']) { const v = ratio(rgba('--on-accent'), rgba(fill)); if (v < 4.5) bad.push(\`on-accent em \${fill}: \${v.toFixed(2)}\`); }
        if (ratio(rgba('--field-edge'), rgba('--surface')) < 3) bad.push('contorno de campo');
        probe.remove();
        return bad;
      })()`);
      assert.deepEqual(low, [], theme);
    }
    nativeTheme.themeSource = 'system';
  });
  await step('falha interna: aviso na própria tela, sem trocar de lugar', async () => {
    await js("phone.on.onAppFailure({ logPath: 'C:\\\\x.log' })");
    assert.equal(await js("els.notice.hidden + '|' + els.noticeTitle.textContent + '|' + transferPanel.hidden"), 'false|Algo falhou, mas o Filink continua aberto|false');
    assert.equal(await js("[...els.noticeActions.children].map((b) => b.textContent).join()"), 'Ver detalhes,Fechar');
    await js('hideNotice()');
  });
  await step('o botão troca o tema e mostra o que está valendo', async () => {
    await js("phone.api.setTheme = async (t) => { phone.theme = t; return t; }; 1");
    for (const [value, label] of [['light', 'Tema claro'], ['dark', 'Tema escuro'], ['system', 'Tema do Windows']]) {
      await js('btnTheme.click()');
      await until(`themeLabel.textContent === '${label}'`, label);
      assert.equal(await js('phone.theme'), value);
    }
    assert.equal(await js('transferPanel.hidden'), false); // trocar o tema não muda de tela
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
