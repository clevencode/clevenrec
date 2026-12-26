const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, screen, nativeTheme } = require('electron');
const { installCrashGuard } = require('./crash-guard');

let mainWindow = null;
// Antes dos outros módulos: uma falha ao carregá-los também tem de ser tratada.
installCrashGuard({ app, dialog, shell, getWindow: () => mainWindow });

const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { spawn, exec, execFile, execFileSync } = require('child_process');
const { OBSWebSocket } = require('obs-websocket-js');
const { autoUpdater } = require('electron-updater');
const { startRemoteServer } = require('./remote-server');
const { startMediaServer } = require('./media-server');
const { createTransferMeter, createArrivalCounter, parseRemoteSizes, formatBytes } = require('./transfer-meter');
const {
  normalizeDevicePath,
  isAllowedDevicePath,
  parentDevicePath,
  shellQuote,
  parseLsLine,
} = require('./device-paths');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'cleven-preview',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

let splashWindow = null;
let scrcpyProcess = null;
let allowWindowClose = false;
let closePromptOpen = false;
let isRecording = false;
let isPaused = false;
let isFinalizing = false;
let finalizePhase = null; // 'stopping' | 'joining' | 'syncing' | null
let stoppingIntentionally = false;
let pausingIntentionally = false;
let obsStartTime = null;
let scrcpyStartTime = null;
let sessionMode = 'capture'; // 'capture' | 'record'
let sessionAudioSource = 'pc'; // 'none' | 'pc-*' | 'phone' | 'phone-mic'
let sessionUseObs = true;
let sessionObsLaunchedByApp = false;
let sessionObsPid = null;
let sessionSegments = []; // caminhos de segmentos scrcpy concluídos (legado / fallback)
let sessionBasePath = null; // arquivo final (sem -partNNN)
let sessionElapsedMs = 0;
let sessionRunningSince = null;
/** Pausas no eixo do vídeo (scrcpy continua; OBS PauseRecord remove áudio nestes intervalos). */
let sessionPauseGaps = []; // { startSec, durationSec }
let pauseBeganAt = null;
let pauseBeganVideoSec = null;
let remoteInfo = { urls: [], primaryUrl: null, port: 8787 };
let mediaServerInfo = { url: null, browseUrl: null, port: 8788 };
let pathCache = null;
const whichCache = new Map();

function isPortableBuild() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) return true;
  try {
    return /-portable(?:\.exe)?$/i.test(app.getPath('exe'));
  } catch (_) {
    return false;
  }
}

let updateState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  version: null,
  percent: 0,
  message: '',
  isPortable: false,
};

function sendUpdateStatus() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('update-status', { ...updateState });
}

function setUpdateStatus(patch) {
  updateState = { ...updateState, ...patch };
  sendUpdateStatus();
}

function initAutoUpdater() {
  updateState.isPortable = isPortableBuild();
  updateState.currentVersion = app.getVersion();

  if (!app.isPackaged) {
    setUpdateStatus({
      status: 'dev',
      message: 'Atualizações automáticas ficam ativas na versão instalada (NSIS).',
    });
    return;
  }

  if (isPortableBuild()) {
    setUpdateStatus({
      status: 'unsupported',
      message: 'Versão portable: baixe o novo instalador em GitHub Releases.',
    });
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => {
    setUpdateStatus({ status: 'checking', message: 'Verificando atualizações…', percent: 0 });
  });

  autoUpdater.on('update-available', (info) => {
    setUpdateStatus({
      status: 'downloading',
      version: info.version,
      message: `Baixando ${info.version}…`,
      percent: 0,
    });
  });

  autoUpdater.on('update-not-available', () => {
    setUpdateStatus({
      status: 'not-available',
      message: 'Você já está na versão mais recente.',
      percent: 0,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    const percent = Math.round(progress.percent || 0);
    setUpdateStatus({
      status: 'downloading',
      message: `Baixando ${updateState.version || 'atualização'}… ${percent}%`,
      percent,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    setUpdateStatus({
      status: 'downloaded',
      version: info.version,
      message: `Versão ${info.version} pronta para instalar.`,
      percent: 100,
    });
  });

  autoUpdater.on('error', (error) => {
    setUpdateStatus({
      status: 'error',
      message: error?.message || 'Falha ao verificar atualização.',
    });
  });
}

async function checkForAppUpdates() {
  updateState.currentVersion = app.getVersion();

  if (!app.isPackaged) {
    setUpdateStatus({
      status: 'dev',
      message: 'Atualizações automáticas ficam ativas na versão instalada (NSIS).',
    });
    return { success: false, status: { ...updateState } };
  }

  if (isPortableBuild()) {
    setUpdateStatus({
      status: 'unsupported',
      message: 'Versão portable: baixe o novo instalador em GitHub Releases.',
    });
    return { success: false, status: { ...updateState } };
  }

  try {
    await autoUpdater.checkForUpdates();
    return { success: true, status: { ...updateState } };
  } catch (error) {
    setUpdateStatus({
      status: 'error',
      message: error?.message || 'Não foi possível verificar atualizações.',
    });
    return { success: false, status: { ...updateState } };
  }
}

function which(cmd) {
  if (whichCache.has(cmd)) return whichCache.get(cmd);
  try {
    const bin = process.platform === 'win32' ? 'where.exe' : 'which';
    const out = execFileSync(bin, [cmd], { encoding: 'utf8' });
    const found = out.split(/\r?\n/).map((s) => s.trim()).find((s) => s && fs.existsSync(s)) || null;
    whichCache.set(cmd, found);
    return found;
  } catch (_) {
    whichCache.set(cmd, null);
    return null;
  }
}

function firstExisting(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function findInWingetPackages(exeName, packageHint) {
  const localAppData = process.env.LOCALAPPDATA || '';
  const wingetRoot = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  if (!fs.existsSync(wingetRoot)) return null;

  try {
    const hint = new RegExp(packageHint, 'i');
    const target = exeName.toLowerCase();
    const packages = fs.readdirSync(wingetRoot).filter((name) => hint.test(name));

    for (const pkg of packages) {
      const pkgDir = path.join(wingetRoot, pkg);
      const stack = [{ dir: pkgDir, depth: 0 }];
      while (stack.length) {
        const { dir, depth } = stack.pop();
        if (depth > 3) continue;
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { continue; }
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isFile() && entry.name.toLowerCase() === target) {
            return full;
          }
          if (entry.isDirectory()) {
            stack.push({ dir: full, depth: depth + 1 });
          }
        }
      }
    }
    return null;
  } catch (_) {
    return null;
  }
}

function resolveScrcpyPath() {
  if (process.env.SCRCPY_PATH && fs.existsSync(process.env.SCRCPY_PATH)) {
    return process.env.SCRCPY_PATH;
  }

  return firstExisting([
    which('scrcpy'),
    which('scrcpy.exe'),
    findInWingetPackages('scrcpy.exe', 'scrcpy'),
  ]) || 'scrcpy';
}

function resolveFfmpegPath() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }

  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

  return firstExisting([
    which('ffmpeg'),
    which('ffmpeg.exe'),
    path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
    findInWingetPackages('ffmpeg.exe', 'ffmpeg|gyan'),
    path.join(programFiles, 'ffmpeg', 'bin', 'ffmpeg.exe'),
    path.join(programFilesX86, 'ffmpeg', 'bin', 'ffmpeg.exe'),
  ]) || 'ffmpeg';
}

function resolveAdbPath(scrcpyPath = config.scrcpyPath) {
  const localAppData = process.env.LOCALAPPDATA || '';
  const besideScrcpy = (scrcpyPath && scrcpyPath.includes(path.sep))
    ? path.join(path.dirname(scrcpyPath), process.platform === 'win32' ? 'adb.exe' : 'adb')
    : null;

  return firstExisting([
    besideScrcpy,
    which('adb'),
    which('adb.exe'),
    path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'adb.exe'),
    findInWingetPackages('adb.exe', 'scrcpy|android'),
  ]) || 'adb';
}

function resolveDefaultRecordDir() {
  try {
    return path.join(app.getPath('downloads'), 'screencopy');
  } catch (_) {
    return path.join(process.env.USERPROFILE || process.cwd(), 'Downloads', 'screencopy');
  }
}

function resolveObsPath() {
  if (process.env.OBS_PATH && fs.existsSync(process.env.OBS_PATH)) {
    return process.env.OBS_PATH;
  }

  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const localAppData = process.env.LOCALAPPDATA || '';

  return firstExisting([
    which('obs64'),
    which('obs64.exe'),
    path.join(programFiles, 'obs-studio', 'bin', '64bit', 'obs64.exe'),
    path.join(programFilesX86, 'obs-studio', 'bin', '64bit', 'obs64.exe'),
    path.join(localAppData, 'Programs', 'obs-studio', 'bin', '64bit', 'obs64.exe'),
    findInWingetPackages('obs64.exe', 'obs'),
  ]);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isObsProcessRunning() {
  try {
    const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq obs64.exe', '/FO', 'CSV', '/NH'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    return /obs64\.exe/i.test(out);
  } catch (_) {
    return false;
  }
}

/** Garante WebSocket ligado (uma vez) para o Filink conectar sem intervenção. */
function getObsWebsocketConfigPath() {
  const appData = process.env.APPDATA || '';
  if (!appData) return null;
  return path.join(appData, 'obs-studio', 'plugin_config', 'obs-websocket', 'config.json');
}

function readObsWebsocketConfig() {
  const cfgPath = getObsWebsocketConfigPath();
  if (!cfgPath || !fs.existsSync(cfgPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  } catch (_) {
    return {};
  }
}

function syncObsPasswordFromConfig() {
  const current = readObsWebsocketConfig();
  if (typeof current.server_port === 'number') {
    config.obsPort = current.server_port;
  }
  // OBS pode ter senha mesmo com auth_required=false no JSON — usar sempre se existir.
  if (current.server_password != null && String(current.server_password).length > 0) {
    config.obsPassword = String(current.server_password);
  } else if (!config.obsPassword) {
    config.obsPassword = '';
  }
}

function ensureObsWebsocketConfig() {
  const cfgPath = getObsWebsocketConfigPath();
  if (!cfgPath) return;

  const dir = path.dirname(cfgPath);
  const current = readObsWebsocketConfig();

  const next = {
    ...current,
    server_enabled: true,
    server_port: Number(current.server_port) || 4455,
  };

  // Só força senha vazia se ainda não houver senha configurada
  if (next.server_password == null) next.server_password = '';
  if (typeof next.auth_required !== 'boolean') {
    next.auth_required = Boolean(next.server_password);
  }

  const changed = JSON.stringify(current) !== JSON.stringify(next);
  if (!changed && fs.existsSync(cfgPath)) {
    syncObsPasswordFromConfig();
    return;
  }

  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(cfgPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
    syncObsPasswordFromConfig();
  } catch (err) {
    console.warn('Não foi possível ajustar config do OBS WebSocket:', err.message);
  }
}

async function tryConnectObs() {
  syncObsPasswordFromConfig();
  const host = config.obsHost || 'localhost';
  const port = config.obsPort || 4455;
  const password = config.obsPassword || '';

  const attempts = password
    ? [password, undefined]
    : [undefined, password];

  for (const pwd of attempts) {
    try {
      try { await obs.disconnect(); } catch (_) { /* ignore */ }
      await obs.connect(`ws://${host}:${port}`, pwd || undefined);
      await obs.call('GetVersion');
      if (pwd) config.obsPassword = pwd;
      return true;
    } catch (_) {
      // tenta próxima combinação
    }
  }

  // Já conectado noutro sítio?
  try {
    await obs.call('GetVersion');
    return true;
  } catch (_) {
    return false;
  }
}

function launchObsInBackground() {
  const obsPath = resolveObsPath();
  if (!obsPath) {
    return {
      success: false,
      message:
        'OBS Studio não encontrado.\n\nInstale o OBS ou defina OBS_PATH com o caminho do obs64.exe.',
    };
  }

  ensureObsWebsocketConfig();

  try {
    const child = spawn(
      obsPath,
      ['--minimize-to-tray', '--disable-shutdown-check'],
      {
        cwd: path.dirname(obsPath),
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      }
    );
    child.unref();
    return { success: true, obsPath, pid: child.pid || null };
  } catch (err) {
    return {
      success: false,
      message: `Não foi possível iniciar o OBS: ${err.message}`,
    };
  }
}

/**
 * Conecta ao OBS; se não estiver aberto, sobe em segundo plano (bandeja)
 * e espera o WebSocket ficar pronto.
 */
async function ensureObsReady({ timeoutMs = 45000 } = {}) {
  syncObsPasswordFromConfig();
  if (await tryConnectObs()) {
    return { success: true, launched: false, pid: null };
  }

  const alreadyRunning = isObsProcessRunning();
  let launchedPid = null;
  if (!alreadyRunning) {
    mainWindow?.webContents.send('status-text', 'Abrindo OBS em segundo plano…');
    const launched = launchObsInBackground();
    if (!launched.success) return launched;
    launchedPid = launched.pid || null;
  } else {
    // OBS aberto mas WS ainda não — tenta habilitar config para próximo boot
    ensureObsWebsocketConfig();
    mainWindow?.webContents.send('status-text', 'Conectando ao OBS…');
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    await sleep(900);
    syncObsPasswordFromConfig();
    if (await tryConnectObs()) {
      return {
        success: true,
        launched: !alreadyRunning,
        pid: alreadyRunning ? null : launchedPid,
      };
    }
  }

  // Falhou: se nós abrimos o OBS, fecha para não deixar órfão
  if (!alreadyRunning && launchedPid) {
    await quitObsProcess(launchedPid);
  }

  return {
    success: false,
    message:
      'OBS não respondeu a tempo.\n\n' +
      'Se for a 1ª vez: abra o OBS → Tools → WebSocket Server Settings → Enable → OK, ' +
      'feche o OBS e tente de novo. O Filink passa a abri-lo sozinho.',
  };
}

function quitObsProcess(pid) {
  return new Promise((resolve) => {
    if (!pid) {
      // fallback: só se tivermos certeza que o app subiu o OBS
      if (process.platform === 'win32') {
        exec('taskkill /IM obs64.exe /T', () => resolve());
      } else {
        exec('pkill -x obs || true', () => resolve());
      }
      return;
    }
    try {
      if (process.platform === 'win32') {
        exec(`taskkill /PID ${pid} /T`, () => {
          setTimeout(() => {
            exec(`taskkill /PID ${pid} /T /F`, () => resolve());
          }, 800);
        });
      } else {
        try { process.kill(pid, 'SIGTERM'); } catch (_) {}
        setTimeout(() => {
          try { process.kill(pid, 'SIGKILL'); } catch (_) {}
          resolve();
        }, 800);
      }
    } catch (_) {
      resolve();
    }
  });
}

async function closeObsIfLaunchedByApp() {
  if (!sessionObsLaunchedByApp) return;
  const pid = sessionObsPid;
  sessionObsLaunchedByApp = false;
  sessionObsPid = null;

  try {
    await obs.disconnect();
  } catch (_) {
    // ignore
  }

  await quitObsProcess(pid);
  console.log('OBS fechado (foi aberto pelo Filink).');
}

const config = {
  scrcpyPath: 'scrcpy',
  adbPath: 'adb',
  obsPath: '',
  recordDir: '',
  recordVideoPath: '',
  obsHost: 'localhost',
  obsPort: 4455,
  obsPassword: '',
  ffmpegPath: 'ffmpeg',
  // defaults do painel
  mode: 'capture',
  connection: 'usb', // 'usb' | 'wifi'
  wifiAddress: '',
  activeSerial: '', // serial ADB escolhido (USB ou host:porta)
  bitrate: '6000K',
  maxFps: '30',
  format: 'mkv',
  maxSize: '0',
  audioSource: 'pc-desktop', // 'none' | 'pc-desktop' | 'pc-mic' | 'pc-both' | 'phone' | 'phone-mic'
  useObsAudio: true, // legado: true quando usa OBS (pc-* ou phone-mic)
  stayAwake: true,
  turnScreenOff: false,
};

const obs = new OBSWebSocket();

function buildRecordPath(dir, format = config.format) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const ext = format === 'mp4' ? 'mp4' : 'mkv';
  return path.join(dir, `screenvid-${stamp}.${ext}`);
}

function getElapsedMs() {
  let ms = sessionElapsedMs;
  if (isRecording && !isPaused && sessionRunningSince) {
    ms += Date.now() - sessionRunningSince;
  }
  return ms;
}

function resetSessionTiming() {
  sessionElapsedMs = 0;
  sessionRunningSince = null;
}

function markSessionRunning() {
  sessionRunningSince = Date.now();
}

function markSessionPausedTiming() {
  sessionElapsedMs = getElapsedMs();
  sessionRunningSince = null;
}

const APP_ICON = path.join(__dirname, 'public', 'icon.png');

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 360,
    height: 420,
    resizable: false,
    maximizable: false,
    minimizable: false,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    center: true,
    show: false,
    backgroundColor: windowBackground(),
    icon: APP_ICON,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  splashWindow.loadFile('splash.html');
  splashWindow.once('ready-to-show', () => {
    splashWindow.show();
  });
}

const WINDOW_DEFAULT = { width: 1200, height: 820 };

function windowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

const THEMES = ['system', 'light', 'dark'];

/** Fundo da janela antes de a página pintar (mesmos valores de --bg). */
function windowBackground() {
  return nativeTheme.shouldUseDarkColors ? '#0a0a0a' : '#f3f3f3';
}

/** O tema escolhido vale para tudo: página, barra de título e diálogos do Windows. */
function loadTheme() {
  try {
    const { theme } = JSON.parse(fs.readFileSync(windowStatePath(), 'utf8'));
    if (THEMES.includes(theme)) nativeTheme.themeSource = theme;
  } catch (_) {
    /* primeira execução: segue o Windows */
  }
  nativeTheme.on('updated', () => mainWindow?.setBackgroundColor(windowBackground()));
}

/** Último tamanho/posição; ignora posições em monitores que já não existem. */
function loadWindowState() {
  try {
    const state = JSON.parse(fs.readFileSync(windowStatePath(), 'utf8'));
    const { x, y, width, height } = state.bounds;
    if (![x, y, width, height].every(Number.isFinite)) throw new Error('estado inválido');
    const visible = screen.getAllDisplays().some(({ workArea: w }) => (
      x + width > w.x + 80 && x < w.x + w.width - 80 && y >= w.y - 8 && y < w.y + w.height - 80
    ));
    return { bounds: visible ? { x, y, width, height } : { width, height }, maximized: !!state.maximized };
  } catch (_) {
    return { bounds: WINDOW_DEFAULT, maximized: true };
  }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    fs.writeFileSync(windowStatePath(), JSON.stringify({
      bounds: mainWindow.getNormalBounds(),
      maximized: mainWindow.isMaximized(),
      theme: nativeTheme.themeSource,
    }));
  } catch (err) {
    console.warn('Falha ao guardar estado da janela:', err.message);
  }
}

/** Fechar a janela nunca descarta uma gravação: salva primeiro e só depois sai. */
async function closeAfterPendingWork() {
  if (closePromptOpen) return;
  closePromptOpen = true;
  try {
    if (activeTransferProc) {
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Filink',
        message: 'Há uma transferência em andamento',
        detail: 'Se sair agora, o arquivo atual fica incompleto.',
        buttons: ['Continuar transferindo', 'Interromper e sair'],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      if (response === 0) return;
      cancelActiveTransfer();
    }
    if (isRecording && !isFinalizing && sessionMode === 'record') {
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Filink',
        message: 'Há uma gravação em andamento',
        detail: 'O Filink pode encerrar, salvar o arquivo e fechar em seguida.',
        buttons: ['Salvar e sair', 'Continuar gravando'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      if (response === 1) return;
    }
    if (isRecording || isFinalizing) {
      const result = await stopEverything();
      // Se algo falhou, a janela fica aberta para a pessoa ver o que aconteceu.
      if (!result.success || result.mergeOk === false) return;
    }
    allowWindowClose = true;
    mainWindow?.close();
  } finally {
    closePromptOpen = false;
  }
}

function createWindow() {
  const windowState = loadWindowState();
  mainWindow = new BrowserWindow({
    ...windowState.bounds,
    minWidth: 420,
    minHeight: 640,
    resizable: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    autoHideMenuBar: true,
    title: 'Filink',
    backgroundColor: windowBackground(),
    icon: APP_ICON
  });

  // A janela tem acesso ao celular e aos arquivos: nunca sai da interface nem abre outra.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  mainWindow.loadFile('index.html');

  mainWindow.on('close', (event) => {
    saveWindowState();
    if (allowWindowClose || !(isRecording || isFinalizing || activeTransferProc)) return;
    event.preventDefault();
    closeAfterPendingWork();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.on('focus', () => mainWindow?.flashFrame(false));

  mainWindow.once('ready-to-show', () => {
    // splash mínimo ~1.2s para leitura da marca
    const reveal = () => {
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.close();
        splashWindow = null;
      }
      mainWindow.show();
      if (windowState.maximized) mainWindow.maximize();
      mainWindow.focus();
    };
    setTimeout(reveal, 1200);
  });
}

function normalizeAudioSource(settings = {}, fallback = config.audioSource || 'pc-desktop') {
  const raw = settings.audioSource != null ? String(settings.audioSource) : '';
  if (
    raw === 'none'
    || raw === 'pc-desktop'
    || raw === 'pc-mic'
    || raw === 'pc-both'
    || raw === 'phone'
    || raw === 'phone-mic'
  ) {
    return raw;
  }
  if (raw === 'pc') return 'pc-desktop'; // legado
  if (typeof settings.useObsAudio === 'boolean') {
    return settings.useObsAudio ? 'pc-desktop' : 'none';
  }
  if (fallback === 'pc') return 'pc-desktop';
  if (
    fallback === 'none'
    || fallback === 'pc-desktop'
    || fallback === 'pc-mic'
    || fallback === 'pc-both'
    || fallback === 'phone'
    || fallback === 'phone-mic'
  ) {
    return fallback;
  }
  return 'pc-desktop';
}

function isPcAudioSource(audioSource) {
  return audioSource === 'pc-desktop' || audioSource === 'pc-mic' || audioSource === 'pc-both';
}

function usesPhoneAudio(audioSource) {
  return audioSource === 'phone' || audioSource === 'phone-mic';
}

function usesObsAudio(audioSource) {
  return isPcAudioSource(audioSource) || audioSource === 'phone-mic';
}

/** Fonte passada ao roteamento OBS (phone-mic = só microfone). */
function obsRoutingSource(audioSource) {
  return audioSource === 'phone-mic' ? 'pc-mic' : audioSource;
}

/**
 * Roteia áudio no OBS: interno, microfone ou ambos.
 * Aceita nomes PT/EN e fontes especiais + da cena.
 */
async function applyObsAudioRouting(audioSource) {
  const wantDesktop = audioSource === 'pc-desktop' || audioSource === 'pc-both';
  const wantMic = audioSource === 'pc-mic' || audioSource === 'pc-both';

  let desktopNames = [];
  let micNames = [];
  const allInputs = [];

  try {
    const special = await obs.call('GetSpecialInputs');
    desktopNames = [special.desktop1, special.desktop2].filter(Boolean);
    micNames = [special.mic1, special.mic2, special.mic3, special.mic4].filter(Boolean);
  } catch (_) {
    // segue para fallback por tipo / nome
  }

  try {
    const listed = await obs.call('GetInputList');
    const inputs = listed?.inputs || [];
    for (const input of inputs) {
      const kind = String(input.inputKind || '');
      const name = input.inputName;
      if (!name) continue;
      allInputs.push({ name, kind });
      if (/wasapi_output_capture|pulse_output_capture|coreaudio_output_capture/i.test(kind)) {
        if (!desktopNames.includes(name)) desktopNames.push(name);
      }
      if (/wasapi_input_capture|pulse_input_capture|coreaudio_input_capture|alsa_input/i.test(kind)) {
        if (!micNames.includes(name)) micNames.push(name);
      }
      // Fallback por nome (PT/EN) quando o kind não veio
      if (/desktop|área de trabalho|area de trabalho|áudio do desktop|audio do desktop|output/i.test(name)
        && !/mic|aux|entrada/i.test(name)) {
        if (!desktopNames.includes(name)) desktopNames.push(name);
      }
      if (/^mic|mic\/aux|microfone|entrada de áudio|entrada de audio|aux audio/i.test(name)) {
        if (!micNames.includes(name)) micNames.push(name);
      }
    }
  } catch (_) {
    // ignore
  }

  if (wantDesktop && desktopNames.length === 0) {
    return {
      success: false,
      message:
        'OBS sem áudio interno (Desktop Audio / Áudio do desktop).\n\n' +
        'No OBS: Settings → Audio → Desktop Audio = Enabled,\n' +
        'ou adicione “Áudio da Área de Trabalho” na cena.',
    };
  }
  if (wantMic && micNames.length === 0) {
    return {
      success: false,
      message:
        'OBS sem microfone (Mic/Aux).\n\n' +
        'No OBS: Settings → Audio → Mic/Aux = Enabled,\n' +
        'ou adicione uma fonte de Microfone na cena.',
    };
  }

  async function setMuteSafe(name, muted) {
    try {
      await obs.call('SetInputMute', { inputName: name, inputMuted: muted });
    } catch (_) {
      try {
        await obs.call('ToggleInputMute', { inputName: name });
        const st = await obs.call('GetInputMute', { inputName: name });
        if (!!st?.inputMuted !== !!muted) {
          await obs.call('ToggleInputMute', { inputName: name });
        }
      } catch (__) {
        // ignore
      }
    }
  }

  async function ensureAudible(name) {
    try {
      await obs.call('SetInputVolume', {
        inputName: name,
        inputVolumeMul: 1.0,
      });
    } catch (_) {
      // ignore
    }
    try {
      // Garante que a fonte está ativa
      const settings = await obs.call('GetInputSettings', { inputName: name });
      if (settings && settings.inputSettings && settings.inputSettings.enabled === false) {
        await obs.call('SetInputSettings', {
          inputName: name,
          inputSettings: { ...settings.inputSettings, enabled: true },
        });
      }
    } catch (_) {
      // ignore
    }
  }

  for (const name of desktopNames) {
    await setMuteSafe(name, !wantDesktop);
    if (wantDesktop) await ensureAudible(name);
  }
  for (const name of micNames) {
    await setMuteSafe(name, !wantMic);
    if (wantMic) await ensureAudible(name);
  }

  return {
    success: true,
    desktopNames,
    micNames,
    wantDesktop,
    wantMic,
  };
}

async function getObsRecordDirectory() {
  try {
    const r = await obs.call('GetRecordDirectory');
    if (r?.recordDirectory) return String(r.recordDirectory);
  } catch (_) {
    // ignore
  }
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const candidates = [
    path.join(home, 'Downloads', 'obsrecord'),
    path.join(home, 'Downloads', 'obs'),
    path.join(home, 'Videos'),
    config.recordDir,
  ].filter(Boolean);
  for (const dir of candidates) {
    if (dir && fs.existsSync(dir)) return dir;
  }
  return candidates[0] || null;
}

function listMediaFiles(dir) {
  if (!dir || !fs.existsSync(dir)) return [];
  try {
    return fs.readdirSync(dir)
      .filter((n) => /\.(mkv|mp4|m4a|flac|wav|mov)$/i.test(n))
      .map((n) => {
        const full = path.join(dir, n);
        let st;
        try { st = fs.statSync(full); } catch (_) { return null; }
        return { path: full, mtimeMs: st.mtimeMs, size: st.size };
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch (_) {
    return [];
  }
}

async function probeHasAudioStream(mediaPath) {
  return new Promise((resolve) => {
    const ffprobe = resolveFfprobePath();
    const args = [
      '-v', 'error',
      '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_type',
      '-of', 'csv=p=0',
      mediaPath,
    ];
    const proc = spawn(ffprobe, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('error', () => resolve(false));
    proc.on('close', () => resolve(/audio/i.test(out)));
  });
}

/**
 * Inicia gravação OBS só para capturar áudio (Desktop / Mic).
 */
async function startObsAudioCapture() {
  try {
    const status = await obs.call('GetRecordStatus');
    if (status?.outputActive) {
      try { await obs.call('StopRecord'); } catch (_) { /* ignore */ }
      await sleep(800);
    }
  } catch (_) {
    // ignore
  }

  await obs.call('StartRecord');
  obsStartTime = Date.now();

  // Confirma que ficou a gravar
  for (let i = 0; i < 10; i += 1) {
    await sleep(200);
    try {
      const st = await obs.call('GetRecordStatus');
      if (st?.outputActive) {
        return { success: true };
      }
    } catch (_) {
      // ignore
    }
  }
  return {
    success: false,
    message:
      'OBS não entrou em gravação.\n\n' +
      'No OBS: confira Settings → Output → Recording (pasta e encoder),\n' +
      'e que há Desktop Audio / Mic ativos.',
  };
}

/**
 * Para a gravação OBS e devolve um arquivo com faixa de áudio válida.
 */
async function stopObsAudioCapture() {
  let outputPath = null;
  const startedBefore = obsStartTime || (Date.now() - 120000);

  try {
    // Se estava em pausa, retoma antes de parar (senão o arquivo pode ficar inválido).
    try {
      const st = await obs.call('GetRecordStatus');
      if (st?.outputPaused) {
        await obs.call('ResumeRecord');
        await sleep(200);
      }
    } catch (_) {
      // ignore
    }

    const stopResp = await obs.call('StopRecord');
    outputPath = stopResp?.outputPath || null;
  } catch (e) {
    console.warn('StopRecord OBS:', e.message);
  }

  if (outputPath) {
    await waitForFileStable(outputPath, { timeoutMs: 15000, idleMs: 500 });
  }

  const dir = await getObsRecordDirectory();
  const candidates = [];
  if (outputPath) candidates.push(outputPath);
  for (const f of listMediaFiles(dir)) {
    if (f.mtimeMs >= startedBefore - 2000 && f.size > 1024) {
      candidates.push(f.path);
    }
  }
  // Pastas extra do perfil local
  const home = process.env.USERPROFILE || '';
  for (const extra of [
    path.join(home, 'Downloads', 'obsrecord'),
    path.join(home, 'Downloads', 'obs'),
  ]) {
    for (const f of listMediaFiles(extra)) {
      if (f.mtimeMs >= startedBefore - 2000 && f.size > 1024) {
        candidates.push(f.path);
      }
    }
  }

  const unique = [...new Set(candidates.filter(Boolean))];
  for (const cand of unique) {
    if (!fs.existsSync(cand)) continue;
    await waitForFileStable(cand, { timeoutMs: 8000, idleMs: 400 });
    if (await probeHasAudioStream(cand)) {
      return { success: true, path: cand };
    }
  }

  // Último recurso: arquivo mais recente na pasta do OBS, mesmo sem probe ok
  const newest = listMediaFiles(dir)[0];
  if (newest && newest.mtimeMs >= startedBefore - 5000) {
    return {
      success: true,
      path: newest.path,
      warning: 'Arquivo OBS sem faixa de áudio detectável — confira Desktop/Mic no OBS.',
    };
  }

  return {
    success: false,
    path: null,
    message:
      'Não foi possível obter o arquivo de áudio do OBS.\n\n' +
      'Verifique Settings → Output → Recording path e se Desktop Audio / Mic estão ativos.',
  };
}

function getSettingsSnapshot() {
  const audioSource = normalizeAudioSource({}, config.audioSource);
  return {
    mode: config.mode,
    connection: config.connection,
    wifiAddress: config.wifiAddress,
    bitrate: config.bitrate,
    maxFps: config.maxFps,
    format: config.format,
    maxSize: config.maxSize,
    audioSource,
    useObsAudio: usesObsAudio(audioSource),
    stayAwake: config.stayAwake,
    turnScreenOff: config.turnScreenOff,
  };
}

function settingsFilePath() {
  return path.join(app.getPath('userData'), 'clevenrec-settings.json');
}

function loadPersistedSettings() {
  try {
    const file = settingsFilePath();
    if (!fs.existsSync(file)) return;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data && typeof data === 'object') applySettings(data, { persist: false });
  } catch (err) {
    console.warn('Não foi possível carregar settings:', err?.message || err);
  }
}

function persistSettings() {
  try {
    fs.writeFileSync(settingsFilePath(), JSON.stringify(getSettingsSnapshot(), null, 2), 'utf8');
  } catch (err) {
    console.warn('Não foi possível salvar settings:', err?.message || err);
  }
}

function applySettings(settings = {}, { persist = true } = {}) {
  const audioSource = normalizeAudioSource(settings, config.audioSource);
  const wifiRaw = settings.wifiAddress != null ? String(settings.wifiAddress).trim() : config.wifiAddress;
  const wifi = normalizeWifiEndpoint(wifiRaw);
  Object.assign(config, {
    mode: settings.mode ?? config.mode,
    connection: settings.connection === 'wifi' || settings.connection === 'usb'
      ? settings.connection
      : config.connection,
    wifiAddress: wifi.empty ? (settings.wifiAddress != null ? '' : config.wifiAddress) : wifi.display,
    bitrate: settings.bitrate ?? config.bitrate,
    maxFps: String(settings.maxFps ?? config.maxFps),
    format: settings.format ?? config.format,
    maxSize: String(settings.maxSize ?? config.maxSize),
    audioSource,
    useObsAudio: usesObsAudio(audioSource),
    stayAwake: settings.stayAwake ?? config.stayAwake,
    turnScreenOff: settings.turnScreenOff ?? config.turnScreenOff,
  });
  if (persist) persistSettings();
  return getSettingsSnapshot();
}

function runAdb(adbPath, args, { timeout = 15000 } = {}) {
  const argv = Array.isArray(args) ? args : String(args).match(/(?:[^\s"]+|"[^"]*")+/g)?.map((s) => s.replace(/^"|"$/g, '')) || [];
  return new Promise((resolve) => {
    execFile(adbPath, argv, { timeout, windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        stdout: (stdout || '').toString(),
        stderr: (stderr || '').toString(),
        error: err,
      });
    });
  });
}

function parseAdbTransferPercent(chunk) {
  const text = String(chunk || '');
  const matches = [...text.matchAll(/\[\s*(\d{1,3})\s*%\]/g)];
  if (!matches.length) return null;
  const n = Number(matches[matches.length - 1][1]);
  if (!Number.isFinite(n)) return null;
  return Math.min(100, Math.max(0, n));
}

function emitTransferProgress(payload = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('transfer-progress', payload);
}

let activeTransferProc = null;
let transferCancelRequested = false;
let transferEtaAnchor = null; // { startedAt, lastPercent, lastAt }

function resetTransferEta(percent = 0) {
  const now = Date.now();
  transferEtaAnchor = {
    startedAt: now,
    lastPercent: Math.max(0, Number(percent) || 0),
    lastAt: now,
  };
}

function estimateTransferEtaSec(percent) {
  const pct = Math.max(0, Math.min(100, Number(percent) || 0));
  if (!transferEtaAnchor || pct < 3) return null;
  const now = Date.now();
  const elapsedSec = (now - transferEtaAnchor.startedAt) / 1000;
  // Evita ETA instável nos primeiros segundos.
  if (elapsedSec < 1.6) return null;
  const rate = pct / elapsedSec; // % / s desde o início
  if (rate < 0.08) return null;
  const remaining = (100 - pct) / rate;
  if (!Number.isFinite(remaining) || remaining < 0) return null;
  return remaining;
}

function formatTransferEta(sec) {
  if (sec == null || !Number.isFinite(sec)) return '';
  if (sec < 25) return 'Menos de 1 min';
  const mins = Math.max(1, Math.ceil(sec / 60));
  if (mins === 1) return 'Cerca de 1 min';
  if (mins < 60) return `Cerca de ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return h === 1 ? 'Cerca de 1 h' : `Cerca de ${h} h`;
  return `Cerca de ${h} h ${m} min`;
}

function killTransferProcess(proc) {
  if (!proc || proc.exitCode !== null) return;
  const pid = proc.pid;
  if (process.platform === 'win32' && pid) {
    try {
      spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      });
      return;
    } catch (_) { /* fallback abaixo */ }
  }
  try { proc.kill(); } catch (_) { /* ignore */ }
}

function cancelActiveTransfer() {
  transferCancelRequested = true;
  emitTransferProgress({
    active: true,
    status: 'canceling',
    indeterminate: true,
    percent: 0,
    canCancel: false,
    label: 'Cancelando…',
    etaLabel: 'Interrompendo a transferência',
  });
  if (activeTransferProc) {
    killTransferProcess(activeTransferProc);
  }
  return { success: true, message: 'Cancelando transferência…' };
}

/** Tamanho dos arquivos pedidos. Sem resposta, o download segue, só que sem porcentagem. */
async function readRemoteSizes(adbPath, serial, remotePaths) {
  const batches = [[]];
  let length = 0;
  for (const remotePath of remotePaths) {
    const quoted = shellQuote(remotePath);
    // O Windows limita o tamanho da linha de comando.
    if (length + quoted.length > 8000) { batches.push([]); length = 0; }
    batches[batches.length - 1].push(quoted);
    length += quoted.length;
  }
  let stdout = '';
  for (const batch of batches) {
    if (transferCancelRequested) break;
    const result = await runAdb(adbPath, [
      '-s', serial, 'shell', `find ${batch.join(' ')} -type f -exec stat -c '%s|%n' {} +`,
    ], { timeout: 60000 });
    stdout += `${result.stdout || ''}\n`;
  }
  return parseRemoteSizes(stdout, remotePaths);
}

function describeProgress({ bytes, speed, etaSec, measuring }, totalBytes) {
  const amount = `${formatBytes(bytes)} de ${formatBytes(totalBytes)}`;
  if (measuring) return `Calculando o tempo… · ${amount}`;
  if (!speed) return `Aguardando o celular… · ${amount}`;
  return `${formatTransferEta(etaSec)} · ${amount} · ${formatBytes(speed)}/s`;
}

/** Acompanha vários itens como um download só: o tempo é o do conjunto, não o do arquivo atual. */
async function createPullTracker(adbPath, serial, remotePaths) {
  const sizes = await readRemoteSizes(adbPath, serial, remotePaths);
  const itemBytes = (p) => sizes.get(p).reduce((sum, file) => sum + file.size, 0);
  const totalBytes = remotePaths.reduce((sum, p) => sum + itemBytes(p), 0);
  const meter = createTransferMeter(totalBytes);
  let before = 0;
  let last = 0;
  return {
    begin(remotePath, localBase, report) {
      if (!totalBytes) return null;
      const arrived = createArrivalCounter(sizes.get(remotePath), localBase, Date.now());
      return async (isCurrent) => {
        const progress = meter.update(before + await arrived());
        if (isCurrent()) report({ ...progress, etaLabel: describeProgress(progress, totalBytes) });
        const advanced = progress.bytes > last;
        last = progress.bytes;
        return advanced;
      };
    },
    end(remotePath) { before += itemBytes(remotePath); },
  };
}

/**
 * adb push/pull. `poll` mede o andamento a cada segundo e diz se houve avanço;
 * havendo, o tempo limite recomeça, para não cortar um download grande que está fluindo.
 */
function runAdbTransfer(adbPath, args, {
  timeout = 30 * 60 * 1000,
  onProgress = null,
  poll = null,
} = {}) {
  const argv = Array.isArray(args) ? args : [];
  return new Promise((resolve) => {
    let settled = false;
    let stdout = '';
    let stderr = '';
    let lastPercent = null;
    let timer = null;
    let pollTimer = null;
    let proc;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(pollTimer);
      if (timer) clearTimeout(timer);
      if (activeTransferProc === proc) activeTransferProc = null;
      resolve(result);
    };

    if (transferCancelRequested) {
      return finish({
        ok: false,
        canceled: true,
        stdout: '',
        stderr: 'Transferência cancelada.',
        error: new Error('canceled'),
      });
    }

    try {
      proc = spawn(adbPath, argv, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      activeTransferProc = proc;
    } catch (err) {
      return finish({
        ok: false,
        stdout: '',
        stderr: err?.message || String(err),
        error: err,
      });
    }

    const armTimeout = () => {
      if (!(timeout > 0)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        killTransferProcess(proc);
        finish({
          ok: false,
          stdout,
          stderr: (stderr + '\nTimeout na transferência.').trim(),
          error: new Error('timeout'),
        });
      }, timeout);
    };
    armTimeout();

    if (poll) {
      const tick = async () => {
        let advanced = false;
        try { advanced = await poll(() => !settled && !transferCancelRequested); } catch (_) { /* tenta de novo */ }
        if (settled) return;
        if (advanced) armTimeout();
        pollTimer = setTimeout(tick, 1000);
      };
      pollTimer = setTimeout(tick, 500);
    }

    const handleChunk = (buf, stream) => {
      const chunk = buf.toString();
      if (stream === 'out') stdout += chunk;
      else stderr += chunk;
      if (typeof onProgress !== 'function') return;
      const pct = parseAdbTransferPercent(chunk);
      if (pct == null || pct === lastPercent) return;
      lastPercent = pct;
      try { onProgress(pct, chunk); } catch (_) { /* ignore */ }
    };

    proc.stdout.on('data', (d) => handleChunk(d, 'out'));
    proc.stderr.on('data', (d) => handleChunk(d, 'err'));
    proc.on('error', (err) => {
      finish({
        ok: false,
        canceled: !!transferCancelRequested,
        stdout,
        stderr: stderr || err.message || String(err),
        error: err,
      });
    });
    proc.on('close', (code) => {
      const canceled = !!transferCancelRequested;
      finish({
        ok: code === 0 && !canceled,
        canceled,
        stdout,
        stderr: canceled
          ? (stderr || 'Transferência cancelada.').trim()
          : stderr,
        error: code === 0 && !canceled ? null : new Error(canceled ? 'canceled' : `adb exit ${code}`),
      });
    });
  });
}

/** Normaliza IP/endpoint Wi‑Fi (host + porta). Guarda só o host em config.wifiAddress. */
function normalizeWifiEndpoint(raw) {
  const value = String(raw || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.');
  if (!value) {
    return { empty: true, host: '', port: '5555', full: '', display: '' };
  }
  let host = value;
  let port = '5555';
  const colon = value.lastIndexOf(':');
  if (colon > 0) {
    const maybeHost = value.slice(0, colon);
    const maybePort = value.slice(colon + 1);
    if (/^\d{1,5}$/.test(maybePort) && Number(maybePort) >= 1 && Number(maybePort) <= 65535) {
      host = maybeHost;
      port = maybePort;
    }
  }
  return {
    empty: false,
    host,
    port,
    full: `${host}:${port}`,
    display: host,
  };
}

/**
 * Parseia `adb devices`.
 * @param {string} stdout
 * @param {{ readyOnly?: boolean }} [opts] readyOnly=true → só state=device (legado)
 */
function parseAdbDevices(stdout, { readyOnly = true } = {}) {
  const rows = [];
  for (const line of String(stdout || '').split('\n').slice(1)) {
    const l = line.trim();
    if (!l) continue;
    const parts = l.split(/\s+/);
    const serial = parts[0];
    const state = parts[1] || '';
    if (!serial || serial === 'List') continue;
    rows.push({
      serial,
      state,
      isWifi: serial.includes(':'),
      ready: state === 'device',
    });
  }
  return readyOnly ? rows.filter((d) => d.ready) : rows;
}

function pickDeviceForMode(devices, mode, wifiAddress = '') {
  const preferWifi = mode === 'wifi';
  const ready = (devices || []).filter((d) => d.ready !== false);
  if (preferWifi) {
    const ep = normalizeWifiEndpoint(wifiAddress);
    if (!ep.empty) {
      const exact = ready.find((d) => d.isWifi && (d.serial === ep.full || d.serial.startsWith(`${ep.host}:`)));
      if (exact) return exact;
    }
    return ready.find((d) => d.isWifi) || null;
  }
  return ready.find((d) => !d.isWifi) || null;
}

function describeAdbBlockers(allDevices, mode) {
  const scoped = (allDevices || []).filter((d) => (mode === 'wifi' ? d.isWifi : !d.isWifi));
  const unauthorized = scoped.filter((d) => d.state === 'unauthorized');
  const offline = scoped.filter((d) => d.state === 'offline');
  if (unauthorized.length) {
    return mode === 'usb'
      ? 'Celular no cabo, mas ADB não autorizado.\n\nDesbloqueie a tela e toque em “Permitir depuração USB”.'
      : `Dispositivo Wi‑Fi não autorizado (${unauthorized[0].serial}).\n\nReconecte com USB uma vez e aceite o aviso.`;
  }
  if (offline.length) {
    return mode === 'usb'
      ? 'Celular offline no ADB.\n\nTroque o cabo/porta USB ou desative/ative Depuração USB.'
      : `Wi‑Fi offline (${offline[0].serial}).\n\nToque em Conectar de novo ou use USB para reativar tcpip 5555.`;
  }
  return null;
}

function binaryLooksAvailable(binPath) {
  if (!binPath) return false;
  if (binPath.includes(path.sep) || binPath.includes('/') || binPath.includes('\\')) {
    return fs.existsSync(binPath);
  }
  // which() já está em cache — evita varredura duplicada no PATH
  return Boolean(which(binPath) || (process.platform === 'win32' && which(`${binPath}.exe`)));
}

function ensureRuntimePaths({ force = false } = {}) {
  if (pathCache && !force) {
    if (!config.recordDir) config.recordDir = pathCache.recordDir;
    return pathCache;
  }

  config.scrcpyPath = resolveScrcpyPath();
  config.ffmpegPath = resolveFfmpegPath();
  config.adbPath = resolveAdbPath(config.scrcpyPath);
  config.obsPath = resolveObsPath() || '';
  if (!config.recordDir) {
    config.recordDir = resolveDefaultRecordDir();
  }
  try {
    fs.mkdirSync(config.recordDir, { recursive: true });
  } catch (_) {
    // ignore
  }
  if (!config.recordVideoPath) {
    config.recordVideoPath = path.join(config.recordDir, 'screenvid.mkv');
  }

  pathCache = {
    scrcpyPath: config.scrcpyPath,
    ffmpegPath: config.ffmpegPath,
    adbPath: config.adbPath,
    obsPath: config.obsPath,
    recordDir: config.recordDir,
  };
  return pathCache;
}

function validateRuntimeBinaries({ needFfmpeg = false } = {}) {
  ensureRuntimePaths();

  if (!binaryLooksAvailable(config.scrcpyPath)) {
    return {
      success: false,
      message:
        'scrcpy não encontrado.\n\nInstale via winget (winget install Genymobile.scrcpy) ' +
        'ou defina a variável de ambiente SCRCPY_PATH com o caminho do scrcpy.exe.',
    };
  }
  if (!binaryLooksAvailable(config.adbPath)) {
    return {
      success: false,
      message:
        'adb não encontrado.\n\nEle costuma vir junto do scrcpy. Reinstale o scrcpy ' +
        'ou coloque adb.exe no PATH.',
    };
  }
  if (needFfmpeg && !binaryLooksAvailable(config.ffmpegPath)) {
    return {
      success: false,
      message:
        'ffmpeg não encontrado (necessário para sync vídeo+áudio).\n\n' +
        'Instale via winget (winget install Gyan.FFmpeg) ou defina FFMPEG_PATH.',
    };
  }
  return { success: true };
}

function initRuntimePaths() {
  ensureRuntimePaths();
}

/** Alias estável — nunca remover; usado por USB/Wi‑Fi e gravação */
function getAdbPath() {
  ensureRuntimePaths();
  return config.adbPath;
}

async function safeIpc(handler, fallbackMessage) {
  try {
    return await handler();
  } catch (err) {
    console.error(fallbackMessage, err);
    return {
      success: false,
      message: err?.message || fallbackMessage,
    };
  }
}

async function detectDeviceWifiIp(adbPath, serial) {
  const base = serial ? ['-s', serial] : [];
  const scripts = [
    [...base, 'shell', 'ip -f inet addr show wlan0'],
    [...base, 'shell', 'ip -f inet addr show wlan1'],
    [...base, 'shell', 'getprop', 'dhcp.wlan0.ipaddress'],
    [...base, 'shell', 'ip route | grep wlan'],
  ];

  for (const cmd of scripts) {
    const res = await runAdb(adbPath, cmd);
    const text = `${res.stdout}\n${res.stderr}`;
    const match = text.match(/\b(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})\b/);
    if (match) return match[1];
  }
  return null;
}

/**
 * USB  → garante aparelho pronto no cabo
 * Wi‑Fi → tcpip 5555 (se USB disponível) + adb connect IP:porta
 * Retorna devices (seriais prontos) + serial escolhido para scrcpy/transferência.
 */
async function activateConnection(connection, wifiAddress = '') {
  const adbPath = getAdbPath();
  const mode = connection === 'wifi' ? 'wifi' : 'usb';
  config.connection = mode;

  if (wifiAddress != null && String(wifiAddress).trim()) {
    const ep = normalizeWifiEndpoint(wifiAddress);
    config.wifiAddress = ep.empty ? '' : ep.display;
  }

  const listAll = async () => {
    const listed = await runAdb(adbPath, ['devices']);
    return parseAdbDevices(listed.stdout, { readyOnly: false });
  };

  if (mode === 'usb') {
    let all = await listAll();
    let usbReady = all.filter((d) => !d.isWifi && d.ready);

    // Só força `adb usb` se ainda não há USB pronto (evita reinício desnecessário)
    if (usbReady.length === 0) {
      await runAdb(adbPath, ['usb']);
      await sleep(1200);
      all = await listAll();
      usbReady = all.filter((d) => !d.isWifi && d.ready);
    }

    if (usbReady.length === 0) {
      const blocker = describeAdbBlockers(all, 'usb');
      return {
        success: false,
        connection: 'usb',
        message: blocker
          || 'Nenhum aparelho USB pronto.\n\nConecte o cabo, ative Depuração USB e aceite o aviso no celular.',
      };
    }

    const chosen = usbReady[0];
    config.activeSerial = chosen.serial;
    return {
      success: true,
      connection: 'usb',
      serial: chosen.serial,
      devices: usbReady.map((d) => d.serial),
      message: usbReady.length === 1
        ? `USB ativo · ${chosen.serial}`
        : `USB ativo · ${usbReady.length} dispositivos (usando ${chosen.serial})`,
    };
  }

  // --- Wi‑Fi / ADB TCP ---
  let all = await listAll();
  let usbReady = all.filter((d) => !d.isWifi && d.ready);
  const wanted = normalizeWifiEndpoint(config.wifiAddress);

  // Já conectado no endpoint desejado?
  const already = pickDeviceForMode(
    all.filter((d) => d.ready),
    'wifi',
    config.wifiAddress
  );
  if (already && (wanted.empty || already.serial === wanted.full || already.serial.startsWith(`${wanted.host}:`))) {
    config.activeSerial = already.serial;
    config.wifiAddress = normalizeWifiEndpoint(already.serial).display;
    return {
      success: true,
      connection: 'wifi',
      serial: already.serial,
      wifiAddress: config.wifiAddress,
      devices: all.filter((d) => d.isWifi && d.ready).map((d) => d.serial),
      message: `ADB Wi‑Fi já conectado · ${already.serial}`,
    };
  }

  // 1ª vez / reativação: USB no cabo → tcpip 5555 + descobrir IP
  if (usbReady.length > 0) {
    const serial = usbReady[0].serial;
    const tcpip = await runAdb(adbPath, ['-s', serial, 'tcpip', '5555']);
    const tcpOut = `${tcpip.stdout} ${tcpip.stderr}`;
    if (!/restarting|5555/i.test(tcpOut) && tcpip.error) {
      return {
        success: false,
        connection: 'wifi',
        message: `Falha ao ativar ADB Wi‑Fi (tcpip 5555).\n\n${tcpOut.trim() || 'Conecte o USB uma vez para autorizar.'}`,
      };
    }
    await sleep(1500);

    if (wanted.empty) {
      const ip = await detectDeviceWifiIp(adbPath, serial);
      if (ip) {
        config.wifiAddress = ip;
      }
    }
  }

  const targetEp = normalizeWifiEndpoint(config.wifiAddress);
  if (targetEp.empty) {
    all = await listAll();
    const wifiReady = all.filter((d) => d.isWifi && d.ready);
    if (wifiReady.length > 0) {
      const chosen = wifiReady[0];
      config.activeSerial = chosen.serial;
      config.wifiAddress = normalizeWifiEndpoint(chosen.serial).display;
      return {
        success: true,
        connection: 'wifi',
        serial: chosen.serial,
        wifiAddress: config.wifiAddress,
        devices: wifiReady.map((d) => d.serial),
        message: `ADB Wi‑Fi já conectado · ${chosen.serial}`,
      };
    }
    const blocker = describeAdbBlockers(all, 'usb');
    return {
      success: false,
      connection: 'wifi',
      message: blocker
        || 'Informe o IP do celular (ex.: 192.168.0.20).\n\nNa 1ª vez: deixe o USB conectado — o app ativa tcpip 5555 e tenta detectar o IP.',
    };
  }

  const target = targetEp.full;
  const connect = await runAdb(adbPath, ['connect', target]);
  const connectOut = `${connect.stdout} ${connect.stderr}`;
  if (!/connected|already connected/i.test(connectOut)) {
    all = await listAll();
    const blocker = describeAdbBlockers(all, 'wifi');
    return {
      success: false,
      connection: 'wifi',
      wifiAddress: config.wifiAddress,
      message: blocker
        || `Não conectou em ${target}.\n\n1. USB uma vez + Depuração USB\n2. Mesmo Wi‑Fi do PC\n3. Confirme o IP\n\n${connectOut.trim()}`,
    };
  }

  all = await listAll();
  const wifiReady = all.filter((d) => d.isWifi && d.ready);
  const chosen = pickDeviceForMode(wifiReady, 'wifi', target) || wifiReady[0] || null;

  if (!chosen) {
    return {
      success: false,
      connection: 'wifi',
      wifiAddress: config.wifiAddress,
      message: `adb connect ok em ${target}, mas o dispositivo ainda não aparece como “device”.\n\nAguarde 2s e toque em Conectar de novo.`,
    };
  }

  config.activeSerial = chosen.serial;
  config.wifiAddress = normalizeWifiEndpoint(chosen.serial).display;

  return {
    success: true,
    connection: 'wifi',
    serial: chosen.serial,
    wifiAddress: config.wifiAddress,
    devices: wifiReady.map((d) => d.serial),
    message: `ADB Wi‑Fi ativo · ${chosen.serial}`,
  };
}

function getStatusPayload() {
  return {
    isRecording,
    isPaused,
    isFinalizing,
    finalizePhase,
    elapsedMs: getElapsedMs(),
    mode: sessionMode,
    audioSource: isRecording || isFinalizing ? sessionAudioSource : config.audioSource,
    useObsAudio: isRecording || isFinalizing ? sessionUseObs : usesObsAudio(config.audioSource),
    videoPath: config.recordVideoPath || sessionBasePath,
    recordDir: config.recordDir,
    settings: getSettingsSnapshot(),
    remote: remoteInfo,
  };
}

const FINALIZE_PHASE_LABEL = {
  stopping: 'ENCERRANDO',
  joining: 'JUNTANDO PARTES',
  syncing: 'SINCRONIZANDO',
};

function formatSyncClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 10);
  return `${m}:${String(r).padStart(2, '0')}.${ms}`;
}

function emitFinalizePhase(phase, detail = {}) {
  finalizePhase = phase;
  const payload = {
    phase,
    label: FINALIZE_PHASE_LABEL[phase] || String(phase || '').toUpperCase(),
    message: detail.message || '',
    needsAudioSync: !!detail.needsAudioSync,
    segmentCount: detail.segmentCount || 0,
    videoDur: detail.videoDur != null ? detail.videoDur : null,
    audioDur: detail.audioDur != null ? detail.audioDur : null,
    finalDur: detail.finalDur != null ? detail.finalDur : null,
  };
  mainWindow?.webContents.send('recording-finalize', payload);
  return payload;
}

function clearFinalizeState() {
  isFinalizing = false;
  finalizePhase = null;
}

// Uma só cópia: a segunda disputaria as portas 8787/8788 e o scrcpy.
const isPrimaryInstance = app.requestSingleInstanceLock();
if (!isPrimaryInstance) app.quit();

app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

app.whenReady().then(async () => {
  if (!isPrimaryInstance) return;
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.cleven.clevenrec');
  }

  protocol.handle('cleven-preview', (request) => {
    try {
      const parsed = new URL(request.url);
      const fileName = parsed.searchParams.get('f');
      if (!fileName || fileName.includes('..') || /[\\/]/.test(fileName)) {
        return new Response('Forbidden', { status: 403 });
      }
      const previewDir = path.resolve(getPreviewDir());
      const full = path.resolve(previewDir, fileName);
      const rel = path.relative(previewDir, full);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(full)) {
        return new Response('Not found', { status: 404 });
      }
      return net.fetch(pathToFileURL(full).href);
    } catch (err) {
      return new Response(err?.message || 'error', { status: 500 });
    }
  });

  initRuntimePaths();
  loadPersistedSettings();
  loadTheme();
  createSplash();
  createWindow();
  initAutoUpdater();
  try {
    remoteInfo = await startRemoteServer({
      getStatus: getStatusPayload,
      getPcRoots: () => getPcMediaRoots(),
      saveSettings: (settings) => ({ success: true, settings: applySettings(settings) }),
      activateConnection: (body = {}) => safeIpc(
        () => {
          ensureRuntimePaths();
          return activateConnection(body.connection || config.connection, body.wifiAddress);
        },
        'Falha ao ativar conexão'
      ),
      start: (options) => safeIpc(
        () => {
          ensureRuntimePaths();
          return startSession(options || {});
        },
        'Falha ao iniciar sessão'
      ),
      pause: () => safeIpc(() => pauseSession(), 'Falha ao pausar'),
      resume: () => safeIpc(() => resumeSession(), 'Falha ao retomar'),
      stop: () => stopEverything(),
    });
    // não guardar o objeto server (não é serializável no IPC)
    remoteInfo = {
      port: remoteInfo.port,
      urls: remoteInfo.urls,
      primaryUrl: remoteInfo.primaryUrl,
    };
    console.log('Remote mobile UI:', remoteInfo.primaryUrl);
    console.log('scrcpy:', config.scrcpyPath);
    console.log('adb:', config.adbPath);
    console.log('ffmpeg:', config.ffmpegPath);
    console.log('obs:', config.obsPath || '(não encontrado)');
    console.log('recordDir:', config.recordDir);
  } catch (err) {
    console.error('Falha ao iniciar servidor remoto:', err.message);
  }

  try {
    const mediaStarted = await startMediaServer({
      getRoots: () => getPcMediaRoots(),
    });
    mediaServerInfo = {
      port: mediaStarted.port,
      url: mediaStarted.url,
      browseUrl: mediaStarted.browseUrl,
    };
    console.log('PC media server:', mediaServerInfo.browseUrl);
  } catch (err) {
    console.error('Falha ao iniciar servidor de mídia PC:', err.message);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    stopEverything().finally(() => app.quit());
  }
});

ipcMain.handle('get-status', () => getStatusPayload());

ipcMain.handle('get-remote-info', () => remoteInfo);

ipcMain.handle('get-media-server-info', () => ({
  ...mediaServerInfo,
  roots: getPcMediaRoots(),
  mobileUrl: remoteInfo.primaryUrl || null,
  mobileFilesUrl: remoteInfo.primaryUrl
    ? `${String(remoteInfo.primaryUrl).replace(/\/$/, '')}/#files`
    : null,
}));

function getPcMediaRoots() {
  ensureRuntimePaths();
  const roots = [];
  const pushRoot = (id, label, dir) => {
    if (!dir) return;
    try {
      const resolved = path.resolve(dir);
      if (!fs.existsSync(resolved)) {
        try { fs.mkdirSync(resolved, { recursive: true }); } catch (_) { /* ignore */ }
      }
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) return;
      if (roots.some((r) => path.resolve(r.path) === resolved)) return;
      roots.push({ id, label, path: resolved });
    } catch (_) { /* ignore */ }
  };

  pushRoot('recordings', 'Gravações', config.recordDir || resolveDefaultRecordDir());
  try { pushRoot('downloads', 'Downloads', app.getPath('downloads')); } catch (_) { /* ignore */ }
  try { pushRoot('videos', 'Vídeos', app.getPath('videos')); } catch (_) { /* ignore */ }
  try { pushRoot('pictures', 'Imagens', app.getPath('pictures')); } catch (_) { /* ignore */ }
  try { pushRoot('desktop', 'Área de trabalho', app.getPath('desktop')); } catch (_) { /* ignore */ }
  return roots;
}

function isPcPathAllowed(localPath) {
  const { resolveUnderRoots } = require('./media-server');
  return !!resolveUnderRoots(localPath, getPcMediaRoots());
}

ipcMain.handle('pc-roots', () => safeIpc(async () => ({
  success: true,
  roots: getPcMediaRoots(),
  mediaServer: mediaServerInfo,
}), 'Falha ao listar pastas do PC'));

ipcMain.handle('pc-list', async (_event, payload = {}) => safeIpc(async () => {
  const { listDir, resolveUnderRoots } = require('./media-server');
  const roots = getPcMediaRoots();
  const requested = payload.path || roots[0]?.path;
  const resolved = resolveUnderRoots(requested, roots);
  if (!resolved) return { success: false, message: 'Caminho do PC não permitido.' };
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return { success: false, message: 'Pasta inválida.' };
  }
  const entries = listDir(resolved).map((e) => ({
    name: e.name,
    path: e.path,
    isDir: e.isDir,
    size: e.size,
    modified: e.mtimeMs,
    permissions: e.isDir ? 'drwx' : '-rw-',
    kind: e.kind,
  }));
  const parentDir = path.dirname(resolved);
  const parent = resolveUnderRoots(parentDir, roots);
  const isExactRoot = roots.some((r) => path.resolve(r.path) === resolved);
  return {
    success: true,
    path: resolved,
    parent: (!isExactRoot && parent && parent !== resolved) ? parent : null,
    entries,
    mediaServer: mediaServerInfo,
  };
}, 'Falha ao listar pasta do PC'));

ipcMain.handle('pc-preview', async (_event, payload = {}) => safeIpc(async () => {
  const localPath = payload.localPath || payload.path || '';
  if (!isPcPathAllowed(localPath)) {
    return { success: false, message: 'Caminho do PC não permitido.' };
  }
  if (!fs.existsSync(localPath) || !fs.statSync(localPath).isFile()) {
    return { success: false, message: 'Arquivo inválido.' };
  }
  const baseName = path.basename(localPath);
  const ext = (baseName.includes('.') ? baseName.split('.').pop() : '').toLowerCase();
  const kind = resolvePreviewKind(ext);
  if (!kind) {
    return { success: false, unsupported: true, message: 'Preview indisponível para este tipo.' };
  }
  const limit = PREVIEW_LIMITS[kind];
  const st = fs.statSync(localPath);
  if (st.size > limit) {
    return {
      success: false,
      tooLarge: true,
      kind,
      message: `Arquivo grande demais para preview (>${formatPreviewLimit(limit)}).`,
    };
  }
  if (!mediaServerInfo?.url) {
    return { success: false, message: 'Servidor de mídia PC indisponível.' };
  }
  const mime = PREVIEW_KINDS[kind].mime(ext);
  const mediaUrl = `${mediaServerInfo.url}/media?path=${encodeURIComponent(path.resolve(localPath))}`;
  const out = {
    success: true,
    kind,
    mime,
    localPath: path.resolve(localPath),
    mediaUrl,
    name: baseName,
    size: st.size,
    source: 'pc',
  };
  if (kind === 'image') {
    out.dataUrl = `data:${mime};base64,${fs.readFileSync(localPath).toString('base64')}`;
  } else if (kind === 'text') {
    const { text, truncated } = readPreviewText(localPath);
    out.text = text;
    out.truncated = truncated;
  }
  return out;
}, 'Falha no preview PC'));

ipcMain.handle('open-media-server', async () => safeIpc(async () => {
  if (!mediaServerInfo?.browseUrl) {
    return { success: false, message: 'Servidor de mídia PC indisponível.' };
  }
  await shell.openExternal(mediaServerInfo.browseUrl);
  return { success: true, url: mediaServerInfo.browseUrl };
}, 'Falha ao abrir servidor de mídia'));

ipcMain.handle('save-settings', (_event, settings) => {
  return { success: true, settings: applySettings(settings) };
});

ipcMain.handle('activate-connection', async (_event, payload = {}) => {
  return safeIpc(async () => {
    const connection = payload.connection || config.connection;
    const wifiAddress = payload.wifiAddress != null ? payload.wifiAddress : config.wifiAddress;
    ensureRuntimePaths();
    return activateConnection(connection, wifiAddress);
  }, 'Falha ao ativar conexão');
});

ipcMain.handle('start-recording', async (_event, options = {}) => {
  return safeIpc(async () => {
    ensureRuntimePaths();
    return startSession(options);
  }, 'Falha ao iniciar sessão');
});

ipcMain.handle('pause-recording', async () => {
  return safeIpc(() => pauseSession(), 'Falha ao pausar');
});

ipcMain.handle('resume-recording', async () => {
  return safeIpc(() => resumeSession(), 'Falha ao retomar');
});

function sessionPayload(extra = {}) {
  return {
    mode: sessionMode,
    audioSource: sessionAudioSource,
    useObsAudio: sessionUseObs,
    videoPath: config.recordVideoPath || sessionBasePath,
    isPaused,
    elapsedMs: getElapsedMs(),
    ...extra,
  };
}

function buildScrcpyArgs(serial, recordPath) {
  const scrcpyArgs = ['-s', serial];

  if (usesPhoneAudio(sessionAudioSource)) {
    scrcpyArgs.push('--audio-source=output');
  } else {
    scrcpyArgs.push('--no-audio');
  }

  if (config.stayAwake) scrcpyArgs.push('--stay-awake');
  if (config.turnScreenOff) scrcpyArgs.push('--turn-screen-off');
  if (config.maxFps && config.maxFps !== '0') {
    scrcpyArgs.push('--max-fps', config.maxFps);
  }
  if (config.maxSize && config.maxSize !== '0') {
    scrcpyArgs.push('--max-size', config.maxSize);
  }
  scrcpyArgs.push('--video-bit-rate', config.bitrate);
  scrcpyArgs.push('--window-title', 'Filink');

  if (recordPath) {
    scrcpyArgs.push('--record', recordPath);
  }

  return scrcpyArgs;
}

function attachScrcpyHandlers(proc) {
  let scrcpyErrorOutput = '';
  const SCRCPY_LOG_CAP = 8000;

  const onScrcpyLog = (d) => {
    const text = d.toString();
    scrcpyErrorOutput += text;
    if (scrcpyErrorOutput.length > SCRCPY_LOG_CAP) {
      scrcpyErrorOutput = scrcpyErrorOutput.slice(-SCRCPY_LOG_CAP);
    }
    if (
      text.includes('Recording started')
      || text.includes('Texture:')
      || text.includes('INFO: Renderer:')
    ) {
      scrcpyStartTime = Date.now();
      if (scrcpyProcess === proc) {
        scrcpyProcess._clevenRecordingReady = true;
      }
    }
  };

  proc.stdout.on('data', onScrcpyLog);
  proc.stderr.on('data', onScrcpyLog);

  proc.on('error', (err) => {
    mainWindow?.webContents.send('recording-error', `Scrcpy não encontrado: ${err.message}`);
  });

  proc.on('close', (code) => {
    if (pausingIntentionally) {
      return;
    }
    if (isRecording && !stoppingIntentionally && code !== 0) {
      const errorLines = scrcpyErrorOutput
        .split('\n')
        .filter((l) => /ERROR/i.test(l))
        .join('\n');
      mainWindow?.webContents.send(
        'recording-error',
        `Scrcpy falhou (código ${code}):\n${errorLines || scrcpyErrorOutput.trim().slice(-300) || 'erro desconhecido'}`
      );
      stopEverything();
    } else if (isRecording && !stoppingIntentionally && code === 0) {
      // Espelho fechado no X: sem scrcpy não há mais vídeo, então encerra e salva o que existe.
      stopEverything();
    }
  });
}

/** Espera o scrcpy começar a gravar de verdade (evita OBS a correr sozinho ~8s). */
function waitForScrcpyRecordingReady({ timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      if (!scrcpyProcess || scrcpyProcess.exitCode != null) {
        return resolve({ success: false, message: 'Scrcpy terminou antes de gravar.' });
      }
      if (scrcpyProcess._clevenRecordingReady) {
        return resolve({ success: true });
      }
      // Arquivo de gravação a crescer = muxer ativo
      if (config.recordVideoPath && fs.existsSync(config.recordVideoPath)) {
        try {
          const sz = fs.statSync(config.recordVideoPath).size;
          if (sz > 8 * 1024) {
            scrcpyStartTime = Date.now();
            scrcpyProcess._clevenRecordingReady = true;
            return resolve({ success: true });
          }
        } catch (_) {
          // ignore
        }
      }
      if (Date.now() - started >= timeoutMs) {
        // Segue mesmo assim — melhor do que falhar; OBS ainda alinha pelo offset.
        scrcpyStartTime = scrcpyStartTime || Date.now();
        return resolve({ success: true, delayed: true });
      }
      setTimeout(tick, 150);
    };
    tick();
  });
}

async function killScrcpyProcess() {
  if (!scrcpyProcess) return;
  const proc = scrcpyProcess;
  scrcpyProcess = null;
  // Já saiu: o PID pode ter sido reutilizado por outro programa.
  if (proc.exitCode !== null || proc.signalCode !== null) return;
  const pid = proc.pid;

  // Encerramento gracioso: no Windows, taskkill /F corta o MKV a meio
  // (duração “fantasma” / arquivo mais curto que a gravação real).
  try {
    if (process.platform === 'win32') {
      await new Promise((resolve) => {
        exec(
          `powershell -NoProfile -Command "$p=Get-Process -Id ${pid} -ErrorAction SilentlyContinue; if($p){$p.CloseMainWindow()|Out-Null}"`,
          { windowsHide: true },
          () => resolve()
        );
      });
      // Também tenta SIGINT/break via taskkill sem /F (WM_CLOSE)
      try { exec(`taskkill /PID ${pid}`); } catch (_) { /* ignore */ }
    } else {
      try { proc.kill('SIGINT'); } catch (_) { /* ignore */ }
    }
  } catch (_) {
    // ignore
  }

  await waitForClose(proc, 15000);

  if (proc.exitCode === null) {
    try {
      if (process.platform === 'win32') {
        exec(`taskkill /PID ${pid} /T /F`);
      } else {
        proc.kill('SIGKILL');
      }
    } catch (_) {
      // ignore
    }
    await waitForClose(proc, 5000);
  }
}

/** Espera o arquivo scrcpy deixar de crescer (flush do muxer). */
async function waitForFileStable(filePath, { timeoutMs = 12000, idleMs = 600 } = {}) {
  if (!filePath || !fs.existsSync(filePath)) return;
  const start = Date.now();
  let lastSize = -1;
  let lastChange = Date.now();
  while (Date.now() - start < timeoutMs) {
    let size = 0;
    try { size = fs.statSync(filePath).size; } catch (_) { return; }
    if (size !== lastSize) {
      lastSize = size;
      lastChange = Date.now();
    } else if (Date.now() - lastChange >= idleMs && size > 0) {
      return;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
}

/**
 * Remuxa MKV/MP4 incompleto (após kill) para recuperar duração real dos packets.
 * Devolve o path utilizável (remux ou original).
 */
async function remuxVideoIfNeeded(videoPath) {
  if (!videoPath || !fs.existsSync(videoPath)) {
    return { path: videoPath, repaired: false };
  }
  const dur = await probeDurationSec(videoPath);
  if (dur && dur > 0.5) {
    return { path: videoPath, repaired: false, duration: dur };
  }

  const ext = path.extname(videoPath) || '.mkv';
  const repairedPath = videoPath.replace(/\.(mkv|mp4)$/i, `-fixed${ext}`);
  const remux = await runFfmpeg([
    '-y',
    '-fflags', '+genpts+igndts',
    '-i', videoPath,
    '-c', 'copy',
    '-avoid_negative_ts', 'make_zero',
    repairedPath,
  ]);
  if (!remux.success || !fs.existsSync(repairedPath)) {
    return { path: videoPath, repaired: false, duration: dur };
  }
  const dur2 = await probeDurationSec(repairedPath);
  if (dur2 && dur2 > (dur || 0)) {
    try { fs.unlinkSync(videoPath); } catch (_) { /* keep both if busy */ }
    try { fs.renameSync(repairedPath, videoPath); } catch (_) {
      return { path: repairedPath, repaired: true, duration: dur2 };
    }
    return { path: videoPath, repaired: true, duration: dur2 };
  }
  try { fs.unlinkSync(repairedPath); } catch (_) { /* ignore */ }
  return { path: videoPath, repaired: false, duration: dur2 || dur };
}

function spawnScrcpyForSession(recordPath) {
  const serial = config.activeSerial;
  if (!serial) {
    return { success: false, message: 'Nenhum dispositivo ADB ativo.' };
  }

  const scrcpyArgs = buildScrcpyArgs(serial, recordPath);
  scrcpyStartTime = Date.now();
  scrcpyProcess = spawn(config.scrcpyPath, scrcpyArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false,
  });
  attachScrcpyHandlers(scrcpyProcess);
  return { success: true };
}

async function startSession(options = {}) {
  if (isRecording) return { success: false, message: 'Já está em execução!' };
  if (isFinalizing) return { success: false, message: 'Aguarde: ainda finalizando a gravação anterior…' };

  applySettings(options);

  sessionMode = config.mode;
  sessionAudioSource = sessionMode === 'record'
    ? normalizeAudioSource({}, config.audioSource)
    : 'none';
  sessionUseObs = usesObsAudio(sessionAudioSource);
  sessionSegments = [];
  sessionPauseGaps = [];
  pauseBeganAt = null;
  pauseBeganVideoSec = null;
  sessionBasePath = null;
  isPaused = false;
  resetSessionTiming();

  try {
    stoppingIntentionally = false;
    pausingIntentionally = false;

    const bins = validateRuntimeBinaries({
      needFfmpeg: sessionUseObs || sessionMode === 'record',
    });
    if (!bins.success) return bins;

    const activated = await activateConnection(config.connection, config.wifiAddress);
    if (!activated.success) {
      return activated;
    }
    if (activated.wifiAddress) {
      config.wifiAddress = normalizeWifiEndpoint(activated.wifiAddress).display;
    }

    const useWifi = config.connection === 'wifi';
    let matching = (activated.devices || []).map((serial) => ({
      serial,
      isWifi: String(serial).includes(':'),
      ready: true,
    })).filter((d) => (useWifi ? d.isWifi : !d.isWifi));

    if (matching.length === 0) {
      const listed = await runAdb(getAdbPath(), ['devices']);
      matching = parseAdbDevices(listed.stdout).filter((d) => (useWifi ? d.isWifi : !d.isWifi));
    }

    const chosen =
      (activated.serial && matching.find((d) => d.serial === activated.serial))
      || pickDeviceForMode(matching, useWifi ? 'wifi' : 'usb', config.wifiAddress)
      || matching[0]
      || null;

    if (!chosen) {
      return {
        success: false,
        message: useWifi
          ? 'ADB Wi‑Fi ativo, mas nenhum dispositivo TCP encontrado.'
          : 'Depuração USB ativa, mas nenhum aparelho no cabo.',
      };
    }

    config.activeSerial = chosen.serial;

    sessionObsLaunchedByApp = false;
    sessionObsPid = null;
    let obsPrepared = false;
    if (sessionUseObs) {
      const obsReady = await ensureObsReady({ timeoutMs: 45000 });
      if (!obsReady.success) {
        return {
          ...obsReady,
          message:
            `${obsReady.message}\n\n` +
            'Dica: troque a fonte de áudio para “Celular” (sem OBS) ou “Só vídeo”.',
        };
      }

      if (obsReady.launched) {
        sessionObsLaunchedByApp = true;
        sessionObsPid = obsReady.pid || null;
      }

      const routed = await applyObsAudioRouting(obsRoutingSource(sessionAudioSource));
      if (!routed.success) {
        await closeObsIfLaunchedByApp();
        return routed;
      }
      obsPrepared = true;
      // NÃO inicia StartRecord ainda — só depois do scrcpy estar a gravar.
      obsStartTime = null;
    } else {
      obsStartTime = null;
    }

    if (sessionMode === 'record') {
      sessionBasePath = buildRecordPath(config.recordDir, config.format);
      config.recordVideoPath = sessionBasePath;
    } else {
      sessionBasePath = null;
      config.recordVideoPath = null;
    }

    const spawned = spawnScrcpyForSession(config.recordVideoPath);
    if (!spawned.success) {
      await closeObsIfLaunchedByApp();
      return spawned;
    }

    // Espera o vídeo scrcpy arrancar antes do OBS — senão o áudio fica ~8s mais longo.
    if (sessionMode === 'record') {
      mainWindow?.webContents.send('status-text', 'Aguardando vídeo scrcpy…');
      const ready = await waitForScrcpyRecordingReady({ timeoutMs: 20000 });
      if (!ready.success) {
        await killScrcpyProcess();
        await closeObsIfLaunchedByApp();
        return ready;
      }
    }

    if (obsPrepared) {
      try {
        mainWindow?.webContents.send('status-text', 'Iniciando áudio OBS…');
        const started = await startObsAudioCapture();
        if (!started.success) {
          await killScrcpyProcess();
          await closeObsIfLaunchedByApp();
          return started;
        }
        // Alinha timestamps: OBS e scrcpy começam quase juntos.
        if (!scrcpyStartTime) scrcpyStartTime = Date.now();
        obsStartTime = Date.now();
      } catch (e) {
        await killScrcpyProcess();
        await closeObsIfLaunchedByApp();
        return {
          success: false,
          message:
            `Erro ao iniciar gravação no OBS: ${e.message}\n\n` +
            'Confirme WebSocket (Tools → WebSocket Server Settings),\n' +
            'cena/fonte de áudio no OBS, ou use áudio do Celular.',
        };
      }
    }

    isRecording = true;
    isPaused = false;
    markSessionRunning();
    const payload = sessionPayload();
    mainWindow?.webContents.send('recording-started', payload);

    const startMsg = sessionMode !== 'record'
      ? 'Captura iniciada!'
      : sessionAudioSource === 'pc-desktop'
        ? 'Gravação iniciada (vídeo + áudio interno do PC)!'
        : sessionAudioSource === 'pc-mic'
          ? 'Gravação iniciada (vídeo + microfone do PC)!'
          : sessionAudioSource === 'pc-both'
            ? 'Gravação iniciada (vídeo + áudio interno e microfone)!'
            : sessionAudioSource === 'phone-mic'
              ? 'Gravação iniciada (vídeo + áudio do celular + microfone)!'
              : sessionAudioSource === 'phone'
                ? 'Gravação iniciada (vídeo + áudio do celular)!'
                : 'Gravação iniciada (só vídeo)!';

    return {
      success: true,
      message: startMsg,
      ...payload,
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

async function pauseSession() {
  if (!isRecording) return { success: false, message: 'Nada em execução.' };
  if (isPaused) return { success: false, message: 'Já está pausado.' };
  if (sessionMode !== 'record') {
    return { success: false, message: 'Pausa só está disponível no modo Gravar.' };
  }

  // Pausa sem cortar recursos: scrcpy/espelho continuam; só congela o cronómetro
  // e pausa o OBS (quando há áudio PC / mic).
  markSessionPausedTiming();
  pauseBeganAt = Date.now();
  pauseBeganVideoSec = scrcpyStartTime
    ? Math.max(0, (pauseBeganAt - scrcpyStartTime) / 1000)
    : Math.max(0, getElapsedMs() / 1000);

  let obsNote = '';
  if (sessionUseObs) {
    try {
      await obs.call('PauseRecord');
    } catch (e) {
      obsNote = ` (OBS: ${e.message})`;
    }
  }

  isPaused = true;
  const payload = sessionPayload();
  mainWindow?.webContents.send('recording-paused', payload);
  return {
    success: true,
    message: `Gravação pausada — espelho mantido.${obsNote}`,
    ...payload,
  };
}

async function resumeSession() {
  if (!isRecording) return { success: false, message: 'Nada em execução.' };
  if (!isPaused) return { success: false, message: 'Não está pausado.' };

  if (pauseBeganAt != null) {
    const durationSec = Math.max(0, (Date.now() - pauseBeganAt) / 1000);
    if (durationSec >= 0.05) {
      sessionPauseGaps.push({
        startSec: pauseBeganVideoSec || 0,
        durationSec,
      });
    }
    pauseBeganAt = null;
    pauseBeganVideoSec = null;
  }

  if (sessionUseObs) {
    try {
      await obs.call('ResumeRecord');
    } catch (e) {
      return {
        success: false,
        message: `Falha ao retomar OBS: ${e.message}`,
      };
    }
  }

  // Garante que o scrcpy ainda está vivo; se caiu, reabre no mesmo arquivo-base.
  if (!scrcpyProcess && sessionBasePath) {
    config.recordVideoPath = sessionBasePath;
    const spawned = spawnScrcpyForSession(config.recordVideoPath);
    if (!spawned.success) return spawned;
  }

  isPaused = false;
  markSessionRunning();
  const payload = sessionPayload();
  mainWindow?.webContents.send('recording-resumed', payload);
  return { success: true, message: 'Gravação retomada.', ...payload };
}

ipcMain.handle('stop-recording', async () => {
  return await stopEverything();
});

function waitForClose(proc, timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (!proc || proc.exitCode !== null) return resolve();
    const timer = setTimeout(resolve, timeoutMs);
    proc.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function finalizeVideoSegments() {
  if (!isPaused && config.recordVideoPath) {
    const current = config.recordVideoPath;
    if (fs.existsSync(current) && !sessionSegments.includes(current)) {
      sessionSegments.push(current);
    }
  }

  const parts = sessionSegments.filter((p) => p && fs.existsSync(p));
  if (parts.length === 0) {
    return { success: false, path: null, message: 'Nenhum segmento de vídeo encontrado.' };
  }

  const outPath = sessionBasePath || parts[0];
  if (parts.length === 1) {
    if (parts[0] !== outPath) {
      try {
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
        fs.renameSync(parts[0], outPath);
        return { success: true, path: outPath };
      } catch (_) {
        return { success: true, path: parts[0] };
      }
    }
    return { success: true, path: outPath };
  }

  const concat = await concatVideoSegments(parts, outPath);
  if (concat.success) {
    for (const part of parts) {
      try {
        if (part !== outPath && fs.existsSync(part)) fs.unlinkSync(part);
      } catch (_) {
        // ignore
      }
    }
    return { success: true, path: outPath };
  }
  return { success: false, path: parts[0], message: concat.message };
}

let stopPromise = null;

/** Encerrar pode vir do painel, do celular ou do próprio scrcpy: todos partilham a mesma finalização. */
function stopEverything() {
  if (!stopPromise) {
    stopPromise = finishSession()
      .catch((err) => {
        console.error('Falha ao encerrar a sessão:', err);
        isRecording = false;
        isPaused = false;
        clearFinalizeState();
        const message = `Falha ao salvar a gravação: ${err?.message || err}`;
        mainWindow?.webContents.send('recording-error', message);
        return { success: false, message };
      })
      .finally(() => {
        stopPromise = null;
        if (mainWindow && !mainWindow.isFocused()) mainWindow.flashFrame(true);
      });
  }
  return stopPromise;
}

async function finishSession() {
  if (!isRecording && !scrcpyProcess && !isFinalizing) {
    return { success: true, message: 'Nada estava em execução.' };
  }

  stoppingIntentionally = true;
  const wasRecord = sessionMode === 'record';
  const usedObs = sessionUseObs;
  const shouldCloseObs = sessionObsLaunchedByApp;
  const audioSrc = sessionAudioSource;
  const needsAudioSync = usedObs && wasRecord;

  // Se ainda estava pausado ao encerrar, fecha o intervalo de pausa.
  if (isPaused && pauseBeganAt != null) {
    const durationSec = Math.max(0, (Date.now() - pauseBeganAt) / 1000);
    if (durationSec >= 0.05) {
      sessionPauseGaps.push({
        startSec: pauseBeganVideoSec || 0,
        durationSec,
      });
    }
    pauseBeganAt = null;
    pauseBeganVideoSec = null;
  }
  markSessionPausedTiming();

  isFinalizing = true;
  emitFinalizePhase('stopping', {
    message: wasRecord
      ? (needsAudioSync
        ? 'Parando a captura — em seguida sincroniza o áudio.'
        : 'Encerrando e salvando o vídeo…')
      : 'Encerrando o espelhamento…',
    needsAudioSync,
  });

  let obsAudioPath = null;
  let obsAudioWarning = '';

  // 1) Para o OBS primeiro — evita áudio a continuar depois do vídeo.
  if (usedObs) {
    const stopped = await stopObsAudioCapture();
    if (stopped.success && stopped.path) {
      obsAudioPath = stopped.path;
      if (stopped.warning) obsAudioWarning = stopped.warning;
    } else {
      obsAudioWarning = stopped.message || 'Áudio OBS não encontrado.';
      console.warn(obsAudioWarning);
    }
  }

  // 2) Fecha o scrcpy com graceful stop para o MKV ficar com duração completa.
  await killScrcpyProcess();
  if (wasRecord && config.recordVideoPath) {
    await waitForFileStable(config.recordVideoPath);
  }

  isRecording = false;
  isPaused = false;

  if (!wasRecord) {
    sessionSegments = [];
    sessionBasePath = null;
    sessionPauseGaps = [];
    pauseBeganAt = null;
    pauseBeganVideoSec = null;
    resetSessionTiming();
    if (shouldCloseObs) await closeObsIfLaunchedByApp();
    clearFinalizeState();
    const captureResult = { success: true, message: 'Captura encerrada.', videoPath: null, synced: false };
    mainWindow?.webContents.send('recording-stopped', captureResult);
    return captureResult;
  }

  await new Promise((r) => setTimeout(r, 400));

  const partsForCount = [...sessionSegments];
  if (config.recordVideoPath && !partsForCount.includes(config.recordVideoPath)) {
    partsForCount.push(config.recordVideoPath);
  }
  const willJoin = partsForCount.filter((p) => p && fs.existsSync(p)).length > 1;

  if (willJoin) {
    emitFinalizePhase('joining', {
      message: 'Juntando os segmentos da pausa em um só arquivo…',
      segmentCount: partsForCount.length,
      needsAudioSync,
    });
  }

  const finalized = await finalizeVideoSegments();
  let videoPath = finalized.path;
  config.recordVideoPath = videoPath;

  if (videoPath) {
    const repaired = await remuxVideoIfNeeded(videoPath);
    videoPath = repaired.path;
    config.recordVideoPath = videoPath;
  }

  let result;
  if (obsAudioPath && videoPath) {
    emitFinalizePhase('syncing', {
      message: audioSrc === 'phone-mic'
        ? 'Misturando áudio do celular com o microfone…'
        : 'Alinhando o áudio do PC com o vídeo…',
      needsAudioSync: true,
    });

    const syncedPath = videoPath.replace(/\.(mkv|mp4)$/i, '-sync.$1');
    const mergeFn = audioSrc === 'phone-mic' ? mixVideoPhoneAndMic : mergeVideoAudio;
    const merge = await mergeFn(videoPath, obsAudioPath, syncedPath);
    if (merge.success) {
      const durNote = (merge.videoDur != null && merge.finalDur != null)
        ? ` (vídeo ${formatSyncClock(merge.videoDur)} + áudio ${formatSyncClock(merge.audioDur)} → ${formatSyncClock(merge.finalDur)})`
        : '';
      result = {
        success: true,
        synced: true,
        mergeOk: true,
        complete: !!merge.complete,
        videoDur: merge.videoDur,
        audioDur: merge.audioDur,
        finalDur: merge.finalDur,
        message: audioSrc === 'phone-mic'
          ? `Pronto: som do celular e microfone sincronizados com o vídeo.${durNote}`
          : (obsAudioWarning
            ? `Pronto: som e vídeo sincronizados.${durNote} Aviso: ${obsAudioWarning}`
            : `Pronto: som e vídeo sincronizados.${durNote}`),
        videoPath: syncedPath,
      };
    } else {
      result = {
        success: true,
        synced: false,
        mergeOk: false,
        complete: false,
        videoDur: merge.videoDur,
        audioDur: merge.audioDur,
        finalDur: merge.finalDur,
        message: `Vídeo salvo, mas a sincronização falhou: ${merge.message}${obsAudioWarning ? ` | ${obsAudioWarning}` : ''}`,
        videoPath,
      };
    }
  } else {
    result = {
      success: true,
      synced: false,
      mergeOk: null,
      message: usedObs && !obsAudioPath
        ? `Vídeo salvo, mas sem áudio OBS. ${obsAudioWarning || ''}`.trim()
        : audioSrc === 'phone' || audioSrc === 'phone-mic'
          ? 'Pronto: vídeo com áudio do celular salvo.'
          : finalized.success
            ? 'Pronto: gravação salva.'
            : `Gravação encerrada. ${finalized.message || ''}`.trim(),
      videoPath,
    };
  }

  sessionSegments = [];
  sessionBasePath = null;
  sessionPauseGaps = [];
  pauseBeganAt = null;
  pauseBeganVideoSec = null;
  resetSessionTiming();

  if (shouldCloseObs) {
    await closeObsIfLaunchedByApp();
  }

  clearFinalizeState();
  mainWindow?.webContents.send('recording-stopped', result);
  return result;
}

function concatVideoSegments(parts, outputPath) {
  return new Promise((resolve) => {
    const listPath = `${outputPath}.concat.txt`;
    const listBody = parts
      .map((p) => `file '${String(p).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
      .join('\n');

    try {
      fs.writeFileSync(listPath, listBody, 'utf8');
    } catch (err) {
      return resolve({ success: false, message: `Lista concat: ${err.message}` });
    }

    const args = [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', listPath,
      '-c', 'copy',
      outputPath,
    ];

    const ff = spawn(config.ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    ff.stderr.on('data', (d) => { stderr += d.toString(); });
    ff.on('error', (err) => {
      try { fs.unlinkSync(listPath); } catch (_) { /* ignore */ }
      resolve({ success: false, message: `ffmpeg não encontrado: ${err.message}` });
    });
    ff.on('close', (code) => {
      try { fs.unlinkSync(listPath); } catch (_) { /* ignore */ }
      if (code === 0) {
        resolve({ success: true });
      } else {
        const lastLines = stderr.trim().split('\n').slice(-5).join('\n');
        resolve({ success: false, message: lastLines || `ffmpeg concat saiu com código ${code}` });
      }
    });
  });
}

function resolveFfprobePath() {
  const ff = String(config.ffmpegPath || 'ffmpeg');
  const probed = ff.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
  if (probed !== ff && fs.existsSync(probed)) return probed;
  const beside = path.join(path.dirname(ff), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
  if (fs.existsSync(beside)) return beside;
  return probed;
}

function probeDurationSec(mediaPath) {
  return new Promise((resolve) => {
    const ffprobe = resolveFfprobePath();
    const args = [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      mediaPath,
    ];
    const proc = spawn(ffprobe, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('error', () => resolve(null));
    proc.on('close', (code) => {
      if (code !== 0) return resolve(null);
      const n = parseFloat(String(out).trim());
      resolve(Number.isFinite(n) && n > 0 ? n : null);
    });
  });
}

function computeAvOffsetSec() {
  if (!obsStartTime || !scrcpyStartTime) return 0;
  // Áudio OBS começa antes do vídeo → cortar o início do áudio.
  return Math.max(0, (scrcpyStartTime - obsStartTime) / 1000);
}

/**
 * Insere silêncio no áudio OBS nos intervalos em que o vídeo (scrcpy) continuou
 * a gravar com o OBS em PauseRecord — alinha os eixos sem cortar o vídeo.
 */
function buildObsAudioAlignFilter(gaps, videoDurSec) {
  const dur = Math.max(0.1, videoDurSec || 0.1);
  const sorted = (gaps || [])
    .map((g) => ({
      startSec: Math.max(0, Number(g.startSec) || 0),
      durationSec: Math.max(0, Number(g.durationSec) || 0),
    }))
    .filter((g) => g.durationSec >= 0.05)
    .sort((a, b) => a.startSec - b.startSec);

  if (sorted.length === 0) {
    return `[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${dur.toFixed(3)}[aout]`;
  }

  const filters = [];
  const concatInputs = [];
  let audioCursor = 0;
  let videoCursor = 0;
  let idx = 0;

  for (const gap of sorted) {
    if (gap.startSec >= dur) break;
    const start = Math.min(gap.startSec, dur);
    const piece = start - videoCursor;
    if (piece > 0.02) {
      const label = `oa${idx}`;
      filters.push(
        `[1:a]atrim=${audioCursor.toFixed(3)}:${(audioCursor + piece).toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[${label}]`
      );
      concatInputs.push(`[${label}]`);
      audioCursor += piece;
      idx += 1;
    }

    const silenceDur = Math.min(gap.durationSec, Math.max(0, dur - start));
    if (silenceDur > 0.02) {
      const label = `os${idx}`;
      filters.push(
        `anullsrc=r=48000:cl=stereo,atrim=0:${silenceDur.toFixed(3)},asetpts=PTS-STARTPTS,aformat=sample_fmts=fltp:channel_layouts=stereo[${label}]`
      );
      concatInputs.push(`[${label}]`);
      idx += 1;
    }
    videoCursor = start + silenceDur;
  }

  const remain = dur - videoCursor;
  if (remain > 0.02) {
    const label = `oa${idx}`;
    filters.push(
      `[1:a]atrim=start=${audioCursor.toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${remain.toFixed(3)}[${label}]`
    );
    concatInputs.push(`[${label}]`);
    idx += 1;
  }

  if (concatInputs.length === 0) {
    return `[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${dur.toFixed(3)}[aout]`;
  }
  if (concatInputs.length === 1) {
    // renomeia a única saída para [aout]
    const last = filters[filters.length - 1];
    filters[filters.length - 1] = last.replace(/\[[^\]]+\]$/, '[aout]');
    return filters.join(';');
  }

  filters.push(`${concatInputs.join('')}concat=n=${concatInputs.length}:v=0:a=1[aout]`);
  return filters.join(';');
}

function runFfmpeg(args) {
  return new Promise((resolve) => {
    const ff = spawn(config.ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    ff.stderr.on('data', (d) => { stderr += d.toString(); });
    ff.on('error', (err) => resolve({ success: false, message: `ffmpeg não encontrado: ${err.message}` }));
    ff.on('close', (code) => {
      if (code === 0) resolve({ success: true });
      else {
        const lastLines = stderr.trim().split('\n').slice(-6).join('\n');
        resolve({ success: false, message: lastLines || `ffmpeg saiu com código ${code}` });
      }
    });
  });
}

async function mergeVideoAudio(videoPath, audioPath, outputPath) {
  if (!fs.existsSync(videoPath)) {
    return { success: false, message: `Vídeo não encontrado: ${videoPath}` };
  }
  if (!fs.existsSync(audioPath)) {
    return { success: false, message: `Áudio do OBS não encontrado: ${audioPath}` };
  }

  const offsetSec = computeAvOffsetSec();
  const videoDur = (await probeDurationSec(videoPath)) || 0;
  const audioDurRaw = (await probeDurationSec(audioPath)) || 0;
  const usefulAudio = Math.max(0, audioDurRaw - offsetSec);
  // Duração final = o mais longo dos dois eixos alinhados — não corta nenhum lado.
  const finalDur = Math.max(videoDur || 0, usefulAudio || 0, 0.1);
  const videoPad = Math.max(0, finalDur - (videoDur || 0));
  const gaps = sessionPauseGaps.slice();

  emitFinalizePhase('syncing', {
    needsAudioSync: true,
    videoDur,
    audioDur: usefulAudio,
    finalDur,
    message:
      `Sync completo: vídeo ${formatSyncClock(videoDur)} · áudio ${formatSyncClock(usefulAudio)}` +
      ` → ${formatSyncClock(finalDur)}` +
      (videoPad > 0.05 ? ' (preenche vídeo até ao fim do áudio)' : '') +
      (usefulAudio + 0.05 < videoDur ? ' (silêncio no fim do áudio)' : ''),
  });

  const audioFilter = buildObsAudioAlignFilter(gaps, finalDur);
  let filter;
  let mapVideo;
  let videoCodecArgs;

  if (videoPad > 0.05) {
    // Congela o último frame para cobrir áudio que sobrou — sem cortar o OBS.
    filter = `[0:v]tpad=stop_mode=clone:stop_duration=${videoPad.toFixed(3)}[vout];${audioFilter}`;
    mapVideo = '[vout]';
    videoCodecArgs = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p'];
  } else {
    // Vídeo intacto (copy) — só processa o áudio até à duração total.
    filter = audioFilter;
    mapVideo = '0:v:0';
    videoCodecArgs = ['-c:v', 'copy'];
  }

  const primaryArgs = [
    '-y',
    '-i', videoPath,
    '-ss', offsetSec.toFixed(3),
    '-i', audioPath,
    '-filter_complex', filter,
    '-map', mapVideo,
    '-map', '[aout]',
    ...videoCodecArgs,
    '-c:a', 'aac',
    '-b:a', '192k',
    '-t', finalDur.toFixed(3),
    outputPath,
  ];

  const primary = await runFfmpeg(primaryArgs);
  if (primary.success) {
    return {
      success: true,
      videoDur,
      audioDur: usefulAudio,
      finalDur,
      complete: true,
    };
  }

  // Fallback: ainda sem -shortest — usa max duration + apad.
  const simpleFilter = videoPad > 0.05
    ? `[0:v]tpad=stop_mode=clone:stop_duration=${videoPad.toFixed(3)}[vout];[1:a]aresample=48000,apad=whole_dur=${finalDur.toFixed(3)}[aout]`
    : `[1:a]aresample=48000,apad=whole_dur=${finalDur.toFixed(3)}[aout]`;
  const simpleArgs = [
    '-y',
    '-i', videoPath,
    '-ss', offsetSec.toFixed(3),
    '-i', audioPath,
    '-filter_complex', simpleFilter,
    '-map', videoPad > 0.05 ? '[vout]' : '0:v:0',
    '-map', '[aout]',
    ...(videoPad > 0.05
      ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p']
      : ['-c:v', 'copy']),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-t', finalDur.toFixed(3),
    outputPath,
  ];
  const simple = await runFfmpeg(simpleArgs);
  if (simple.success) {
    return {
      success: true,
      message: 'Sync completo (fallback).',
      videoDur,
      audioDur: usefulAudio,
      finalDur,
      complete: true,
    };
  }
  return {
    success: false,
    message: primary.message || simple.message || 'Falha ao mesclar áudio OBS',
    videoDur,
    audioDur: usefulAudio,
    finalDur,
  };
}

/** Mistura áudio do celular (scrcpy) com microfone OBS — sem cortar nenhum lado. */
async function mixVideoPhoneAndMic(videoPath, audioPath, outputPath) {
  if (!fs.existsSync(videoPath)) {
    return { success: false, message: `Vídeo não encontrado: ${videoPath}` };
  }
  if (!fs.existsSync(audioPath)) {
    return { success: false, message: `Áudio do OBS não encontrado: ${audioPath}` };
  }

  const offsetSec = computeAvOffsetSec();
  const videoDur = (await probeDurationSec(videoPath)) || 0;
  const audioDurRaw = (await probeDurationSec(audioPath)) || 0;
  const usefulAudio = Math.max(0, audioDurRaw - offsetSec);
  const finalDur = Math.max(videoDur || 0, usefulAudio || 0, 0.1);
  const videoPad = Math.max(0, finalDur - (videoDur || 0));
  const gaps = sessionPauseGaps.slice();

  emitFinalizePhase('syncing', {
    needsAudioSync: true,
    videoDur,
    audioDur: usefulAudio,
    finalDur,
    message:
      `Sync celular+mic: vídeo ${formatSyncClock(videoDur)} · mic ${formatSyncClock(usefulAudio)}` +
      ` → ${formatSyncClock(finalDur)}`,
  });

  const micAlign = buildObsAudioAlignFilter(gaps, finalDur).replace('[aout]', '[mic]');
  const filter = (
    (videoPad > 0.05
      ? `[0:v]tpad=stop_mode=clone:stop_duration=${videoPad.toFixed(3)}[vout];`
      : '')
    + `${micAlign};`
    + `[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${finalDur.toFixed(3)}[phone];`
    + `[phone][mic]amix=inputs=2:duration=longest:dropout_transition=0,apad=whole_dur=${finalDur.toFixed(3)}[aout]`
  );

  const args = [
    '-y',
    '-i', videoPath,
    '-ss', offsetSec.toFixed(3),
    '-i', audioPath,
    '-filter_complex', filter,
    '-map', videoPad > 0.05 ? '[vout]' : '0:v:0',
    '-map', '[aout]',
    ...(videoPad > 0.05
      ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p']
      : ['-c:v', 'copy']),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-t', finalDur.toFixed(3),
    outputPath,
  ];

  const mixed = await runFfmpeg(args);
  if (mixed.success) {
    return {
      success: true,
      videoDur,
      audioDur: usefulAudio,
      finalDur,
      complete: true,
    };
  }
  return mergeVideoAudio(videoPath, audioPath, outputPath);
}

ipcMain.handle('choose-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (!result.canceled) {
    config.recordDir = result.filePaths[0];
    if (pathCache) pathCache.recordDir = config.recordDir;
    return { dir: config.recordDir, preview: buildRecordPath(config.recordDir) };
  }
  return null;
});

/** Volumes removíveis sob /storage (exclui emulated/self). */
async function listRemovableStorageRoots(adbPath, serial) {
  const result = await runAdb(
    adbPath,
    ['-s', serial, 'shell', 'ls', '-1', '/storage'],
    { timeout: 12000 },
  );
  const names = (result.stdout || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((name) => {
      const lower = name.toLowerCase();
      return lower !== 'emulated' && lower !== 'self' && !lower.startsWith('.');
    });

  const roots = [];
  for (const name of names) {
    const pathValue = normalizeDevicePath(`/storage/${name}`);
    // Confirma que a pasta lista (volume montado)
    const probe = await runAdb(
      adbPath,
      ['-s', serial, 'shell', 'ls', '-la', '--', shellQuote(`${pathValue}/`)],
      { timeout: 8000 },
    );
    if (!probe.ok && !(probe.stdout || '').trim()) continue;
    roots.push({
      id: `sd:${name}`,
      label: roots.length === 0 ? 'Cartão SD' : `Cartão SD (${name})`,
      path: pathValue,
      volume: name,
    });
  }
  return roots;
}

async function getPrimaryDeviceSerial() {
  ensureRuntimePaths();
  const adbPath = getAdbPath();
  const listed = await runAdb(adbPath, ['devices']);
  const devices = parseAdbDevices(listed.stdout || '');
  if (!devices.length) {
    const all = parseAdbDevices(listed.stdout || '', { readyOnly: false });
    const blocker = describeAdbBlockers(all, config.connection);
    return {
      success: false,
      message: blocker || 'Nenhum dispositivo ADB conectado.',
      devices: [],
    };
  }

  // Respeita o modo de conexão do painel (Wi‑Fi ≠ preferir USB às cegas)
  const chosen =
    pickDeviceForMode(devices, config.connection, config.wifiAddress)
    || (config.activeSerial && devices.find((d) => d.serial === config.activeSerial))
    || devices[0];

  return { success: true, serial: chosen.serial, devices };
}

ipcMain.handle('transfer-devices', async () => safeIpc(async () => {
  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  return {
    success: true,
    serial: info.serial,
    devices: info.devices,
    message: `${info.devices.length} dispositivo(s)`,
  };
}, 'Falha ao listar dispositivos'));

ipcMain.handle('transfer-roots', async () => safeIpc(async () => {
  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  ensureRuntimePaths();
  const adbPath = getAdbPath();
  const removable = await listRemovableStorageRoots(adbPath, info.serial);
  return {
    success: true,
    serial: info.serial,
    roots: [
      {
        id: 'internal',
        label: 'Armazenamento interno',
        path: '/sdcard',
        aliases: ['/storage/emulated/0'],
      },
      ...removable,
    ],
  };
}, 'Falha ao listar raízes de armazenamento'));

ipcMain.handle('transfer-list', async (_event, payload = {}) => safeIpc(async () => {
  const dir = normalizeDevicePath(payload.path || '/sdcard/Download');
  if (!isAllowedDevicePath(dir)) {
    return { success: false, message: 'Pasta não permitida. Use /sdcard ou /storage.' };
  }
  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;

  ensureRuntimePaths();
  const adbPath = getAdbPath();
  // /sdcard é um atalho: sem a barra final, o ls mostraria o atalho em vez do conteúdo.
  const base = ['-s', info.serial, 'shell', 'ls', '-la', '--', shellQuote(`${dir}/`)];
  const result = await runAdb(adbPath, base, { timeout: 20000 });
  if (!result.ok && !(result.stdout || '').trim()) {
    return {
      success: false,
      message: (result.stderr || result.stdout || 'Não foi possível listar a pasta.').trim().slice(0, 240),
      path: dir,
      serial: info.serial,
    };
  }

  const entries = (result.stdout || '')
    .split(/\r?\n/)
    .map(parseLsLine)
    .filter(Boolean)
    .sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });

  return {
    success: true,
    path: dir,
    parent: parentDevicePath(dir),
    serial: info.serial,
    entries,
  };
}, 'Falha ao listar pasta do celular'));

ipcMain.handle('transfer-choose-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    title: 'Escolher arquivos para enviar',
  });
  if (result.canceled || !result.filePaths?.length) return { success: false, canceled: true };
  return {
    success: true,
    files: result.filePaths,
    kind: 'files',
  };
});

ipcMain.handle('transfer-choose-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Escolher pasta para enviar',
  });
  if (result.canceled || !result.filePaths?.length) return { success: false, canceled: true };
  return {
    success: true,
    files: result.filePaths,
    kind: 'folder',
  };
});

ipcMain.handle('transfer-choose-save-dir', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Salvar arquivos do celular em…',
  });
  if (result.canceled || !result.filePaths?.[0]) return { success: false, canceled: true };
  return { success: true, dir: result.filePaths[0] };
});

ipcMain.handle('transfer-push', async (_event, payload = {}) => safeIpc(async () => {
  const remoteDir = normalizeDevicePath(payload.remoteDir || '/sdcard/Download');
  if (!isAllowedDevicePath(remoteDir)) {
    return { success: false, message: 'Destino não permitido. Use /sdcard ou /storage.' };
  }
  const paths = Array.isArray(payload.files) ? payload.files.filter(Boolean) : [];
  if (!paths.length) return { success: false, message: 'Nenhum arquivo ou pasta selecionado.' };

  const items = [];
  for (const localPath of paths) {
    if (!fs.existsSync(localPath)) {
      return { success: false, message: `Caminho inválido: ${localPath}` };
    }
    const st = fs.statSync(localPath);
    if (!st.isFile() && !st.isDirectory()) {
      return { success: false, message: `Tipo não suportado: ${localPath}` };
    }
    items.push({
      path: localPath,
      name: path.basename(localPath),
      isDir: st.isDirectory(),
    });
  }

  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  ensureRuntimePaths();
  const adbPath = getAdbPath();

  transferCancelRequested = false;
  resetTransferEta(0);

  const sent = [];
  const total = items.length;
  for (let i = 0; i < items.length; i += 1) {
    if (transferCancelRequested) {
      emitTransferProgress({ active: false, canceled: true });
      return {
        success: false,
        canceled: true,
        message: sent.length
          ? `Transferência cancelada. Já enviados: ${sent.join(', ')}`
          : 'Transferência cancelada.',
        sent,
        serial: info.serial,
      };
    }

    const item = items[i];
    const basePercent = Math.round((i / Math.max(1, total)) * 100);
    emitTransferProgress({
      active: true,
      phase: 'push',
      indeterminate: true,
      percent: basePercent,
      current: i + 1,
      total,
      name: item.name,
      etaSec: null,
      etaLabel: '',
      canCancel: true,
      label: total > 1
        ? `Enviando ${i + 1}/${total}: ${item.name}`
        : `Enviando: ${item.name}`,
    });

    // adb push copia pastas recursivamente para remoteDir/nome
    const result = await runAdbTransfer(
      adbPath,
      ['-s', info.serial, 'push', item.path, remoteDir + '/'],
      {
        timeout: 30 * 60 * 1000,
        onProgress: (filePercent) => {
          const overall = ((i + (filePercent / 100)) / Math.max(1, total)) * 100;
          const percent = Math.round(Math.min(99, overall));
          const etaSec = estimateTransferEtaSec(percent);
          emitTransferProgress({
            active: true,
            phase: 'push',
            indeterminate: false,
            percent,
            filePercent,
            current: i + 1,
            total,
            name: item.name,
            etaSec,
            etaLabel: formatTransferEta(etaSec),
            canCancel: true,
            label: total > 1
              ? `Enviando ${i + 1}/${total}: ${item.name}`
              : `Enviando: ${item.name}`,
          });
        },
      }
    );
    if (result.canceled || transferCancelRequested) {
      emitTransferProgress({ active: false, canceled: true });
      return {
        success: false,
        canceled: true,
        message: sent.length
          ? `Transferência cancelada. Já enviados: ${sent.join(', ')}`
          : 'Transferência cancelada.',
        sent,
        serial: info.serial,
      };
    }
    if (!result.ok) {
      emitTransferProgress({ active: false });
      return {
        success: false,
        message: (result.stderr || result.stdout || `Falha ao enviar ${item.name}`).trim().slice(0, 300),
        sent,
        serial: info.serial,
      };
    }
    sent.push(item.isDir ? `${item.name}/` : item.name);
  }

  emitTransferProgress({
    active: true,
    phase: 'push',
    indeterminate: false,
    percent: 100,
    current: total,
    total,
    name: items[items.length - 1]?.name || '',
    etaSec: 0,
    etaLabel: '',
    canCancel: false,
    label: 'Envio concluído',
  });

  const folders = items.filter((i) => i.isDir).length;
  const files = items.length - folders;
  let message;
  if (items.length === 1) {
    message = items[0].isDir
      ? `Pasta enviada: ${items[0].name} → ${remoteDir}`
      : `Enviado: ${items[0].name} → ${remoteDir}`;
  } else if (folders && files) {
    message = `${files} arquivo(s) + ${folders} pasta(s) → ${remoteDir}`;
  } else if (folders) {
    message = `${folders} pasta(s) enviada(s) → ${remoteDir}`;
  } else {
    message = `${files} arquivos enviados → ${remoteDir}`;
  }

  return {
    success: true,
    message,
    sent,
    path: remoteDir,
    serial: info.serial,
  };
}, 'Falha ao enviar arquivo/pasta'));

/** Nomes já existentes no destino. O armazenamento do Android e o do Windows ignoram maiúsculas. */
async function listDestinationNames(direction, dir) {
  if (direction === 'pull') {
    return { success: true, names: await fs.promises.readdir(dir) };
  }
  const remoteDir = normalizeDevicePath(dir);
  if (!isAllowedDevicePath(remoteDir)) {
    return { success: false, message: 'Destino não permitido. Use /sdcard ou /storage.' };
  }
  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  ensureRuntimePaths();
  const result = await runAdb(getAdbPath(), ['-s', info.serial, 'shell', 'ls', '-1', '-a', '--', shellQuote(`${remoteDir}/`)], { timeout: 20000 });
  if (!result.ok) {
    return { success: false, message: (result.stderr || 'Não foi possível verificar a pasta de destino.').trim().slice(0, 240) };
  }
  return { success: true, names: result.stdout.split(/\r?\n/) };
}

ipcMain.handle('transfer-resolve-conflicts', async (_event, payload = {}) => safeIpc(async () => {
  const names = Array.isArray(payload.names) ? payload.names.map(String) : [];
  const listing = await listDestinationNames(payload.direction, String(payload.dir || ''));
  if (!listing.success) return listing;
  const existing = new Set(listing.names.map((n) => n.toLowerCase()));
  const conflicts = names.filter((n) => existing.has(n.toLowerCase()));
  if (!conflicts.length) return { success: true, keep: names };

  const others = names.length - conflicts.length;
  const canSkip = names.length > 1;
  const shown = conflicts.slice(0, 5).join('\n');
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    title: 'Filink',
    message: conflicts.length === 1
      ? `“${conflicts[0]}” já existe no destino`
      : `${conflicts.length} itens já existem no destino`,
    detail: [
      conflicts.length > 1 ? `${shown}${conflicts.length > 5 ? `\n… e mais ${conflicts.length - 5}` : ''}\n` : '',
      'Substituir apaga a versão que está lá. Pastas são mescladas, e os arquivos de mesmo nome são substituídos.',
    ].filter(Boolean).join('\n'),
    buttons: canSkip
      ? ['Substituir', others ? `Pular e transferir ${others === 1 ? 'o outro' : `os outros ${others}`}` : 'Pular todos', 'Cancelar']
      : ['Substituir', 'Cancelar'],
    defaultId: canSkip ? 2 : 1,
    cancelId: canSkip ? 2 : 1,
    noLink: true,
  });
  if (response === 0) return { success: true, keep: names };
  if (canSkip && response === 1) return { success: true, keep: names.filter((n) => !conflicts.includes(n)) };
  return { success: false, canceled: true, message: 'Transferência cancelada. Nada foi alterado.' };
}, 'Falha ao verificar o destino'));

ipcMain.handle('transfer-pull', async (_event, payload = {}) => safeIpc(async () => {
  const requested = Array.isArray(payload.remotePaths) ? payload.remotePaths : [payload.remotePath];
  const remotePaths = requested.filter(Boolean).map(normalizeDevicePath);
  const localDir = payload.localDir;
  if (!remotePaths.length || !remotePaths.every(isAllowedDevicePath)) {
    return { success: false, message: 'Selecione um arquivo/pasta em /sdcard ou /storage.' };
  }
  if (!localDir || !fs.existsSync(localDir)) {
    return { success: false, message: 'Pasta local inválida.' };
  }

  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  ensureRuntimePaths();
  const adbPath = getAdbPath();
  const total = remotePaths.length;
  const localPaths = [];
  const doneSuffix = () => (localPaths.length ? ` Já baixados: ${localPaths.length} de ${total}.` : '');

  transferCancelRequested = false;
  let tracker = null;

  for (let i = 0; i < total; i += 1) {
    const remotePath = remotePaths[i];
    const name = path.posix.basename(remotePath);
    const report = (extra) => emitTransferProgress({
      active: true,
      phase: 'pull',
      indeterminate: false,
      current: i + 1,
      total,
      name,
      etaSec: null,
      etaLabel: '',
      canCancel: true,
      label: total > 1 ? `Baixando ${i + 1}/${total}: ${name}` : `Baixando: ${name}`,
      ...extra,
    });
    if (!tracker) {
      report({ indeterminate: true, percent: 0, etaLabel: 'Calculando o tempo…' });
      tracker = await createPullTracker(adbPath, info.serial, remotePaths);
    }
    const poll = tracker.begin(remotePath, path.join(localDir, name), report);
    if (!poll) report({ indeterminate: true, percent: Math.round((i / total) * 100) });

    const result = transferCancelRequested ? { canceled: true } : await runAdbTransfer(
      adbPath,
      ['-s', info.serial, 'pull', remotePath, localDir],
      { timeout: 30 * 60 * 1000, poll }
    );
    if (result.canceled || transferCancelRequested) {
      emitTransferProgress({ active: false, canceled: true });
      return {
        success: false,
        canceled: true,
        message: `Transferência cancelada.${doneSuffix()}`,
        localPaths,
        serial: info.serial,
      };
    }
    if (!result.ok) {
      emitTransferProgress({ active: false });
      const reason = (result.stderr || result.stdout || 'Falha ao baixar.').trim().slice(0, 300);
      return {
        success: false,
        message: `${name}: ${reason}${doneSuffix()}`,
        localPaths,
        serial: info.serial,
      };
    }
    tracker.end(remotePath);
    localPaths.push(path.join(localDir, name));
  }

  emitTransferProgress({
    active: true,
    phase: 'pull',
    indeterminate: false,
    percent: 100,
    current: total,
    total,
    name: path.posix.basename(remotePaths[total - 1]),
    etaSec: 0,
    etaLabel: '',
    canCancel: false,
    label: 'Download concluído',
  });

  return {
    success: true,
    message: total === 1
      ? `Baixado: ${path.basename(localPaths[0])} → ${localDir}`
      : `${total} itens baixados → ${localDir}`,
    localDir,
    localPaths,
    serial: info.serial,
  };
}, 'Falha ao baixar arquivo'));

/** Só tipos de visualização: abrir um instalador ou script vindo do celular iria executá-lo. */
const OPENABLE_EXT = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'heif', 'svg', 'tif', 'tiff', 'raw', 'dng',
  'mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm', '3gp', 'm4v', 'flv', 'ts', 'mpeg', 'mpg',
  'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma', 'opus', 'amr',
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'odt', 'ods', 'odp',
  'csv', 'json', 'xml', 'md', 'epub', 'pages', 'numbers', 'key', 'log',
]);
const OPEN_COPY_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Pasta nova por arquivo aberto; cópias com mais de um dia são apagadas. */
function createOpenCopyDir() {
  const base = path.join(app.getPath('temp'), 'clevenrec-open');
  fs.mkdirSync(base, { recursive: true });
  for (const name of fs.readdirSync(base)) {
    const dir = path.join(base, name);
    try {
      if (Date.now() - fs.statSync(dir).mtimeMs > OPEN_COPY_MAX_AGE_MS) fs.rmSync(dir, { recursive: true, force: true });
    } catch (_) { /* ainda em uso por outro programa */ }
  }
  return fs.mkdtempSync(path.join(base, 'a-'));
}

ipcMain.handle('transfer-open', async (_event, payload = {}) => safeIpc(async () => {
  const remotePath = normalizeDevicePath(payload.remotePath || '');
  if (!isAllowedDevicePath(remotePath)) return { success: false, message: 'Caminho não permitido.' };
  const name = path.posix.basename(remotePath).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  if (!OPENABLE_EXT.has(path.extname(name).slice(1).toLowerCase())) {
    return { success: false, message: 'Este tipo de arquivo não abre direto. Use Baixar.' };
  }
  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  ensureRuntimePaths();
  const localPath = path.join(createOpenCopyDir(), name);

  transferCancelRequested = false;
  const report = (extra) => emitTransferProgress({
    active: true,
    phase: 'pull',
    current: 1,
    total: 1,
    name,
    etaSec: null,
    etaLabel: '',
    canCancel: true,
    label: `Abrindo: ${name}`,
    ...extra,
  });
  report({ indeterminate: true, percent: 0, etaLabel: 'Calculando o tempo…' });
  const tracker = await createPullTracker(getAdbPath(), info.serial, [remotePath]);
  const poll = tracker.begin(remotePath, localPath, (extra) => report({ indeterminate: false, ...extra }));
  if (!poll) report({ indeterminate: true, percent: 0 });
  const result = await runAdbTransfer(getAdbPath(), ['-s', info.serial, 'pull', remotePath, localPath], {
    timeout: 30 * 60 * 1000,
    poll,
  });
  const canceled = !!(result.canceled || transferCancelRequested);
  emitTransferProgress({ active: false, canceled });
  if (canceled) return { success: false, canceled: true, message: 'Abertura cancelada.' };
  if (!result.ok) {
    return { success: false, message: (result.stderr || result.stdout || 'Falha ao ler o arquivo.').trim().slice(0, 300) };
  }
  const openError = await shell.openPath(localPath);
  if (openError) return { success: false, message: 'O Windows não tem um programa para abrir este arquivo. Use Baixar.' };
  return { success: true, localPath };
}, 'Falha ao abrir arquivo'));

ipcMain.handle('transfer-cancel', async () => {
  return cancelActiveTransfer();
});

const PREVIEW_TEXT_MAX = 512 * 1024;
const PREVIEW_LIMITS = {
  image: 15 * 1024 * 1024,
  audio: 40 * 1024 * 1024,
  video: 80 * 1024 * 1024,
  pdf: 40 * 1024 * 1024,
  text: 8 * 1024 * 1024, // pull cap; content truncated to PREVIEW_TEXT_MAX
};

const PREVIEW_KINDS = {
  image: {
    ext: new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg']),
    mime: (ext) => (
      ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
        : ext === 'png' ? 'image/png'
          : ext === 'gif' ? 'image/gif'
            : ext === 'webp' ? 'image/webp'
              : ext === 'bmp' ? 'image/bmp'
                : ext === 'svg' ? 'image/svg+xml'
                  : 'application/octet-stream'
    ),
  },
  audio: {
    ext: new Set(['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus']),
    mime: (ext) => (
      ext === 'mp3' ? 'audio/mpeg'
        : ext === 'wav' ? 'audio/wav'
          : ext === 'flac' ? 'audio/flac'
            : ext === 'aac' ? 'audio/aac'
              : ext === 'ogg' ? 'audio/ogg'
                : ext === 'm4a' ? 'audio/mp4'
                  : ext === 'opus' ? 'audio/ogg'
                    : 'audio/mpeg'
    ),
  },
  video: {
    ext: new Set(['mp4', 'webm', 'mkv', 'mov', '3gp', 'm4v']),
    mime: (ext) => (
      ext === 'webm' ? 'video/webm'
        : ext === 'mkv' ? 'video/x-matroska'
          : ext === 'mov' ? 'video/quicktime'
            : ext === '3gp' ? 'video/3gpp'
              : 'video/mp4'
    ),
  },
  pdf: {
    ext: new Set(['pdf']),
    mime: () => 'application/pdf',
  },
  text: {
    ext: new Set(['txt', 'md', 'json', 'xml', 'csv', 'log']),
    mime: (ext) => (
      ext === 'json' ? 'application/json'
        : ext === 'xml' ? 'application/xml'
          : ext === 'csv' ? 'text/csv'
            : ext === 'md' ? 'text/markdown'
              : 'text/plain'
    ),
  },
};

function resolvePreviewKind(ext) {
  for (const [kind, spec] of Object.entries(PREVIEW_KINDS)) {
    if (spec.ext.has(ext)) return kind;
  }
  return null;
}

function formatPreviewLimit(bytes) {
  const mb = Math.round(bytes / (1024 * 1024));
  return `${mb} MB`;
}

function getPreviewDir() {
  const dir = path.join(app.getPath('temp'), 'clevenrec-preview');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function clearPreviewDir(exceptFile = null) {
  const dir = getPreviewDir();
  try {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (exceptFile && path.resolve(full) === path.resolve(exceptFile)) continue;
      try { fs.unlinkSync(full); } catch (_) { /* ignore */ }
    }
  } catch (_) { /* ignore */ }
}

function toPreviewMediaUrl(localPath) {
  return `cleven-preview://preview/?f=${encodeURIComponent(path.basename(localPath))}`;
}

function readPreviewText(localPath) {
  const buf = fs.readFileSync(localPath);
  let text;
  try {
    text = buf.toString('utf8');
    if (text.includes('\uFFFD') && buf.includes(0)) {
      text = buf.toString('latin1');
    }
  } catch (_) {
    text = buf.toString('latin1');
  }
  const truncated = text.length > PREVIEW_TEXT_MAX;
  if (truncated) text = text.slice(0, PREVIEW_TEXT_MAX);
  return { text, truncated };
}

ipcMain.handle('transfer-preview', async (_event, payload = {}) => safeIpc(async () => {
  const remotePath = normalizeDevicePath(payload.remotePath || '');
  if (!remotePath || !isAllowedDevicePath(remotePath)) {
    return { success: false, message: 'Caminho remoto inválido.' };
  }
  const baseName = path.posix.basename(remotePath);
  const ext = (baseName.includes('.') ? baseName.split('.').pop() : '').toLowerCase();
  const kind = resolvePreviewKind(ext);
  if (!kind) {
    return { success: false, unsupported: true, message: 'Preview indisponível para este tipo.' };
  }

  const limit = PREVIEW_LIMITS[kind];
  const sizeHint = Number(payload.size);
  if (Number.isFinite(sizeHint) && sizeHint > limit) {
    return {
      success: false,
      tooLarge: true,
      kind,
      message: `Arquivo grande demais para preview (>${formatPreviewLimit(limit)}).`,
    };
  }

  const info = await getPrimaryDeviceSerial();
  if (!info.success) return info;
  ensureRuntimePaths();
  const adbPath = getAdbPath();
  const previewDir = getPreviewDir();
  clearPreviewDir();

  const safeName = baseName.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 120) || `preview.${ext}`;
  const localPath = path.join(previewDir, `${Date.now()}-${safeName}`);

  const pullTimeout = kind === 'video' ? 3 * 60 * 1000 : 90 * 1000;
  const result = await runAdb(
    adbPath,
    ['-s', info.serial, 'pull', remotePath, localPath],
    { timeout: pullTimeout }
  );
  if (!result.ok || !fs.existsSync(localPath)) {
    return {
      success: false,
      kind,
      message: (result.stderr || result.stdout || 'Falha ao puxar preview.').trim().slice(0, 240),
      serial: info.serial,
    };
  }

  const stat = fs.statSync(localPath);
  if (stat.size > limit) {
    try { fs.unlinkSync(localPath); } catch (_) { /* ignore */ }
    return {
      success: false,
      tooLarge: true,
      kind,
      message: `Arquivo grande demais para preview (>${formatPreviewLimit(limit)}).`,
    };
  }

  const mime = PREVIEW_KINDS[kind].mime(ext);
  const mediaUrl = toPreviewMediaUrl(localPath);
  const payloadOut = {
    success: true,
    kind,
    mime,
    localPath,
    mediaUrl,
    url: pathToFileURL(localPath).href,
    name: baseName,
    size: stat.size,
    serial: info.serial,
  };

  if (kind === 'image') {
    payloadOut.dataUrl = `data:${mime};base64,${fs.readFileSync(localPath).toString('base64')}`;
  } else if (kind === 'text') {
    const { text, truncated } = readPreviewText(localPath);
    payloadOut.text = text;
    payloadOut.truncated = truncated;
  }

  return payloadOut;
}, 'Falha no preview'));

const THUMB_MAX_BYTES = 10 * 1024 * 1024;

/** Bytes de uma imagem para a miniatura da grade. Lidos direto, sem arquivo temporário. */
ipcMain.handle('file-thumb', async (_event, payload = {}) => safeIpc(async () => {
  const ext = path.extname(String(payload.path || '')).slice(1).toLowerCase();
  if (resolvePreviewKind(ext) !== 'image' || Number(payload.size) > THUMB_MAX_BYTES) return { success: false };
  const mime = PREVIEW_KINDS.image.mime(ext);
  if (payload.source === 'pc') {
    if (!isPcPathAllowed(payload.path)) return { success: false };
    return { success: true, mime, bytes: await fs.promises.readFile(payload.path) };
  }
  const remotePath = normalizeDevicePath(payload.path);
  if (!isAllowedDevicePath(remotePath)) return { success: false };
  const info = await getPrimaryDeviceSerial();
  if (!info.success) return { success: false };
  ensureRuntimePaths();
  const bytes = await new Promise((resolve) => {
    // Um só argumento: separado, o exec-out trataria as aspas como parte do nome.
    execFile(getAdbPath(), ['-s', info.serial, 'exec-out', `cat ${shellQuote(remotePath)}`], {
      timeout: 20000, windowsHide: true, encoding: 'buffer', maxBuffer: THUMB_MAX_BYTES,
    }, (err, stdout) => resolve(err ? null : stdout));
  });
  return bytes?.length ? { success: true, mime, bytes } : { success: false };
}, 'Falha na miniatura'));

ipcMain.handle('get-theme', () => nativeTheme.themeSource);

ipcMain.handle('set-theme', (_event, theme) => {
  if (!THEMES.includes(theme)) return nativeTheme.themeSource;
  nativeTheme.themeSource = theme;
  saveWindowState();
  return theme;
});

ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('get-update-status', () => ({
  ...updateState,
  currentVersion: app.getVersion(),
}));

ipcMain.handle('check-for-updates', async () => checkForAppUpdates());

ipcMain.handle('install-update', () => {
  if (updateState.status !== 'downloaded') {
    return { success: false, message: 'Nenhuma atualização pronta para instalar.' };
  }
  if (isRecording || isFinalizing) {
    return { success: false, message: 'Encerre a gravação antes de instalar a atualização.' };
  }
  autoUpdater.quitAndInstall(false, true);
  return { success: true };
});

ipcMain.handle('open-external', async (_event, url) => {
  if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return { success: false, message: 'URL inválida.' };
  }
  await shell.openExternal(url);
  return { success: true };
});

ipcMain.handle('show-in-folder', async (_event, target) => {
  if (!target || typeof target !== 'string' || !fs.existsSync(target)) {
    return { success: false, message: 'Arquivo não encontrado. Ele pode ter sido movido.' };
  }
  shell.showItemInFolder(path.resolve(target));
  return { success: true };
});

ipcMain.handle('open-path', async (_event, target) => {
  if (!target || typeof target !== 'string') {
    return { success: false, message: 'Caminho inválido.' };
  }
  const resolved = path.resolve(target);
  if (!fs.existsSync(resolved)) {
    return { success: false, message: 'Pasta ou arquivo não encontrado.' };
  }
  const err = await shell.openPath(resolved);
  if (err) return { success: false, message: err };
  return { success: true };
});
