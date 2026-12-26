const fs = require('fs');
const path = require('path');

const MAX_LOG_BYTES = 256 * 1024;
const START_GRACE_MS = 5000;
const RELOAD_WINDOW_MS = 60000;
const MAX_RELOADS = 2;

/**
 * Falha inesperada: em vez da janela técnica do Electron, o app guarda o detalhe num
 * arquivo e volta para onde estava. Só interrompe a pessoa se não houver como continuar.
 */
function installCrashGuard({ app, dialog, shell, proc = process, getWindow, now = Date.now }) {
  const logPath = () => path.join(app.getPath('userData'), 'filink-erros.log');
  let startTimer = null;
  let asking = false;
  let reloads = [];

  const usable = () => {
    const win = getWindow();
    return win && !win.isDestroyed() && win.isVisible() && !win.webContents.isCrashed() ? win : null;
  };

  function log(kind, err) {
    const text = `[${new Date(now()).toISOString()}] ${kind}\n${err?.stack || err}\n\n`;
    console.error(text);
    try {
      const file = logPath();
      const full = fs.existsSync(file) && fs.statSync(file).size > MAX_LOG_BYTES;
      fs.writeFileSync(file, text, { flag: full ? 'w' : 'a' });
    } catch (_) {
      /* sem disco para o registro: a falha original importa mais */
    }
  }

  /** Último recurso: não há tela para onde voltar. */
  async function askRestart(message) {
    if (asking) return;
    asking = true;
    await app.whenReady();
    const { response } = await dialog.showMessageBox({
      type: 'warning',
      title: 'Filink',
      message,
      detail: 'Suas configurações e gravações estão guardadas.',
      buttons: ['Tentar de novo', 'Ver detalhes e fechar', 'Fechar'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (response === 0) app.relaunch();
    if (response === 1) await shell.openPath(logPath());
    app.exit(response === 0 ? 0 : 1);
  }

  /** Com a janela aberta, avisa dentro dela; na abertura, espera para ver se ela aparece. */
  function report(notify) {
    const win = usable();
    if (win) {
      if (notify) win.webContents.send('app-failure', { logPath: logPath() });
      return;
    }
    if (startTimer) return;
    startTimer = setTimeout(() => {
      startTimer = null;
      if (usable()) report(notify);
      else askRestart('O Filink não conseguiu abrir').catch(() => app.exit(1));
    }, START_GRACE_MS);
  }

  proc.on('uncaughtException', (err) => {
    log('erro', err);
    report(true);
  });
  // Uma promessa sem tratamento não para o app: fica no registro, sem aviso.
  proc.on('unhandledRejection', (err) => {
    log('promessa', err);
    report(false);
  });
  app.on('render-process-gone', (_event, contents, details) => {
    const win = getWindow();
    if (details.reason === 'clean-exit' || !win || win.isDestroyed() || win.webContents !== contents) return;
    log('tela', `${details.reason} (${details.exitCode})`);
    reloads = reloads.filter((at) => now() - at < RELOAD_WINDOW_MS);
    if (reloads.length >= MAX_RELOADS) {
      askRestart('A tela do Filink parou de responder').catch(() => app.exit(1));
      return;
    }
    reloads.push(now());
    // A gravação vive no processo principal: a tela recarrega e retoma o estado atual.
    win.webContents.once('did-finish-load', () => win.webContents.send('app-failure', { logPath: logPath(), reloaded: true }));
    setImmediate(() => { if (!win.isDestroyed()) win.webContents.reload(); });
  });
}

module.exports = { installCrashGuard };
