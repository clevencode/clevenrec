const els = {
  modeCapture: document.getElementById('modeCapture'),
  modeRecord: document.getElementById('modeRecord'),
  connUsb: document.getElementById('connUsb'),
  connWifi: document.getElementById('connWifi'),
  wifiAddress: document.getElementById('wifiAddress'),
  wifiShell: document.getElementById('wifiShell'),
  wifiHint: document.getElementById('wifiHint'),
  wifiPortHint: document.getElementById('wifiPortHint'),
  btnClearWifi: document.getElementById('btnClearWifi'),
  btnConnectWifi: document.getElementById('btnConnectWifi'),
  bitrate: document.getElementById('bitrate'),
  maxFps: document.getElementById('maxFps'),
  maxSize: document.getElementById('maxSize'),
  format: document.getElementById('format'),
  useObsAudio: document.getElementById('useObsAudio'),
  audioSource: document.getElementById('audioSource'),
  stayAwake: document.getElementById('stayAwake'),
  turnScreenOff: document.getElementById('turnScreenOff'),
  audioOff: document.getElementById('audioOff'),
  audioPc: document.getElementById('audioPc'),
  audioPhone: document.getElementById('audioPhone'),
  audioPcDesktop: document.getElementById('audioPcDesktop'),
  audioPcMic: document.getElementById('audioPcMic'),
  audioPcBoth: document.getElementById('audioPcBoth'),
  pcAudioField: document.getElementById('pcAudioField'),
  phoneMicField: document.getElementById('phoneMicField'),
  phoneMicAlso: document.getElementById('phoneMicAlso'),
  audioHint: document.getElementById('audioHint'),
  modeHint: document.getElementById('modeHint'),
  optionsHint: document.getElementById('optionsHint'),
  screenKeep: document.getElementById('screenKeep'),
  screenDefault: document.getElementById('screenDefault'),
  screenOff: document.getElementById('screenOff'),
  recordDir: document.getElementById('recordDir'),
  filePath: document.getElementById('filePath'),
  btnFolder: document.getElementById('btnFolder'),
  btnStart: document.getElementById('btnStart'),
  btnStartLabel: document.getElementById('btnStartLabel'),
  btnPause: document.getElementById('btnPause'),
  btnPauseLabel: document.getElementById('btnPauseLabel'),
  btnStopLabel: document.getElementById('btnStopLabel'),
  btnStop: document.getElementById('btnStop'),
  statusPill: document.getElementById('statusPill'),
  statusText: document.getElementById('statusText'),
  recClock: document.getElementById('recClock'),
  recClockTime: document.getElementById('recClockTime'),
  hintText: document.getElementById('hintText'),
  connStatus: document.getElementById('connStatus'),
  qualityTitle: document.getElementById('qualityTitle'),
  qualityHint: document.getElementById('qualityHint'),
  remoteUrl: document.getElementById('remoteUrl'),
  remoteQr: document.getElementById('remoteQr'),
  btnCopyRemote: document.getElementById('btnCopyRemote'),
  remoteFeedback: document.getElementById('remoteFeedback'),
  notice: document.getElementById('notice'),
  noticeTitle: document.getElementById('noticeTitle'),
  noticeText: document.getElementById('noticeText'),
  noticeActions: document.getElementById('noticeActions'),
  updateVersion: document.getElementById('updateVersion'),
  updateStatus: document.getElementById('updateStatus'),
  updateProgress: document.getElementById('updateProgress'),
  updateProgressBar: document.getElementById('updateProgressBar'),
  btnCheckUpdate: document.getElementById('btnCheckUpdate'),
  btnInstallUpdate: document.getElementById('btnInstallUpdate'),
  btnOpenReleases: document.getElementById('btnOpenReleases'),
  transferDevice: document.getElementById('transferDevice'),
  transferPath: document.getElementById('transferPath'),
  transferCrumb: document.getElementById('transferCrumb'),
  transferList: document.getElementById('transferList'),
  transferHint: document.getElementById('transferHint'),
  transferProgress: document.getElementById('transferProgress'),
  transferProgressLabel: document.getElementById('transferProgressLabel'),
  transferProgressPct: document.getElementById('transferProgressPct'),
  transferProgressBar: document.getElementById('transferProgressBar'),
  transferProgressTrack: document.getElementById('transferProgressTrack'),
  transferProgressEta: document.getElementById('transferProgressEta'),
  btnTransferCancel: document.getElementById('btnTransferCancel'),
  transferType: document.getElementById('transferType'),
  filesView: document.getElementById('filesView'),
  transferSearch: document.getElementById('transferSearch'),
  transferSelectAll: document.getElementById('transferSelectAll'),
  btnTransferSendPc: document.getElementById('btnTransferSendPc'),
  filesTable: document.getElementById('filesTable'),
  filesMenu: document.getElementById('filesMenu'),
  transferRoots: document.getElementById('transferRoots'),
  transferSource: document.getElementById('transferSource'),
  btnOpenMediaServer: document.getElementById('btnOpenMediaServer'),
  transferPreview: document.getElementById('transferPreview'),
  transferPreviewFrame: document.getElementById('transferPreviewFrame'),
  btnDetails: document.getElementById('btnDetails'),
  detailsStageText: document.getElementById('detailsStageText'),
  detailsStageAction: document.getElementById('detailsStageAction'),
  detailsProps: document.getElementById('detailsProps'),
  detailsList: document.getElementById('detailsList'),
  detailsListTitle: document.getElementById('detailsListTitle'),
  detailsListItems: document.getElementById('detailsListItems'),
  transferPreviewIcon: document.getElementById('transferPreviewIcon'),
  transferPreviewImg: document.getElementById('transferPreviewImg'),
  transferPreviewName: document.getElementById('transferPreviewName'),
  transferPreviewInfo: document.getElementById('transferPreviewInfo'),
  transferPreviewMedia: document.getElementById('transferPreviewMedia'),
  transferPreviewAudio: document.getElementById('transferPreviewAudio'),
  transferPreviewVideo: document.getElementById('transferPreviewVideo'),
  transferPreviewPdf: document.getElementById('transferPreviewPdf'),
  transferPreviewText: document.getElementById('transferPreviewText'),
  btnTransferOpen: document.getElementById('btnTransferOpen'),
  btnTransferRefresh: document.getElementById('btnTransferRefresh'),
  btnTransferPushFiles: document.getElementById('btnTransferPushFiles'),
  btnTransferPushFolder: document.getElementById('btnTransferPushFolder'),
  btnTransferPull: document.getElementById('btnTransferPull'),
  transferPanel: document.getElementById('transferPanel'),
};

/* —— Seções —— */

const VIEWS = {
  session: document.getElementById('view-session'),
  files: els.transferPanel,
  remote: document.getElementById('view-remote'),
  updates: document.getElementById('view-updates'),
};
const VIEW_KEYS = Object.keys(VIEWS);
/** Opções à vista no lugar de um menu: o grupo tem `value` e `disabled`, como um campo. */
function setupChoice(group) {
  const buttons = [...group.querySelectorAll('.mode-btn')];
  const hint = document.getElementById(`${group.id}Hint`);
  const selected = () => buttons.find((b) => b.classList.contains('active'));
  Object.defineProperty(group, 'value', {
    get: () => selected().dataset.value,
    set(value) {
      const next = buttons.find((b) => b.dataset.value === String(value));
      if (!next) return; // ajuste salvo que não existe mais: fica o atual
      buttons.forEach((b) => {
        b.classList.toggle('active', b === next);
        b.setAttribute('aria-checked', b === next ? 'true' : 'false');
      });
      hint.textContent = next.dataset.hint;
    },
  });
  Object.defineProperty(group, 'disabled', {
    get: () => buttons[0].disabled,
    set(disabled) { buttons.forEach((b) => { b.disabled = !!disabled; }); },
  });
  buttons.forEach((b) => b.addEventListener('click', () => {
    group.value = b.dataset.value;
    group.dispatchEvent(new Event('change'));
  }));
}
[els.bitrate, els.maxFps, els.maxSize, els.format].forEach(setupChoice);

const LAST_VIEW_KEY = 'clevenrec.view';

function showView(name) {
  if (!VIEWS[name]) return;
  VIEW_KEYS.forEach((key) => { VIEWS[key].hidden = key !== name; });
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    if (btn.dataset.view === name) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  localStorage.setItem(LAST_VIEW_KEY, name);
}

/** Aviso curto na navegação, para o que acontece fora da seção aberta. */
function setNavBadge(name, text, label = '') {
  const badge = document.getElementById(`navBadge-${name}`);
  if (!badge) return;
  badge.textContent = text;
  if (text && label) badge.setAttribute('aria-label', label);
  else badge.removeAttribute('aria-label');
}

document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => showView(btn.dataset.view));
});
showView(localStorage.getItem(LAST_VIEW_KEY) || 'session');

/* —— Aparência —— */

const THEME_LABELS = { system: 'Tema do Windows', light: 'Tema claro', dark: 'Tema escuro' };
let theme = 'system';

function syncTheme(next) {
  if (THEME_LABELS[next]) theme = next;
  document.getElementById('themeLabel').textContent = THEME_LABELS[theme];
}

document.getElementById('btnTheme').addEventListener('click', async () => {
  const order = Object.keys(THEME_LABELS);
  syncTheme(await window.api.setTheme(order[(order.indexOf(theme) + 1) % order.length]));
});
window.api.getTheme().then(syncTheme).catch(() => {});

/* —— Avisos —— */

function hideNotice() {
  els.notice.hidden = true;
}

/** Aviso não bloqueante: fica até ser fechado ou substituído. Ações: [{ label, run }]. */
function showNotice({ tone = '', title, text = '', actions = [] }) {
  els.notice.hidden = false;
  els.notice.classList.toggle('is-error', tone === 'error');
  els.notice.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  els.noticeTitle.textContent = title;
  els.noticeText.textContent = text;
  els.noticeActions.replaceChildren(...[...actions, { label: 'Fechar', run: hideNotice }].map(({ label, run }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-ghost';
    btn.textContent = label;
    btn.addEventListener('click', run);
    return btn;
  }));
}

/** Mensagens do processo principal: a 1ª linha é o problema, o resto é como resolver. */
function showErrorNotice(message, fallback, actions = []) {
  const [title, ...rest] = String(message || fallback).split('\n');
  showNotice({ tone: 'error', title: title.trim() || fallback, text: rest.join('\n').trim(), actions });
}

window.api.onAppFailure(({ logPath, reloaded }) => showNotice({
  tone: 'error',
  title: reloaded ? 'A tela foi recarregada após uma falha' : 'Algo falhou, mas o Filink continua aberto',
  text: 'Repita a última ação. Se voltar a acontecer, veja os detalhes.',
  actions: [{ label: 'Ver detalhes', run: () => window.api.openPath(logPath) }],
}));

/** Uma falha inesperada vira resposta de erro: a tela nunca fica esperando para sempre. */
async function settle(call) {
  try {
    return (await call) || { success: false };
  } catch (err) {
    return { success: false, message: String(err?.message || '').replace(/^Error invoking remote method '[^']*': (Error: )?/, '') };
  }
}

async function runFileAction(action, target) {
  const result = await action(target);
  if (result && !result.success) showErrorNotice(result.message, 'Não foi possível abrir o arquivo.');
}

function showSavedNotice(result) {
  let title = 'Gravação salva';
  if (sessionError) title = 'A gravação foi interrompida; o que foi gravado está salvo';
  else if (result.mergeOk === false) title = 'Vídeo salvo, mas sem o áudio sincronizado';
  showNotice({
    tone: sessionError ? 'error' : '',
    title,
    text: [sessionError, result.mergeOk === false && result.message, result.videoPath].filter(Boolean).join('\n'),
    actions: [
      { label: 'Abrir vídeo', run: () => runFileAction(window.api.openPath, result.videoPath) },
      { label: 'Mostrar na pasta', run: () => runFileAction(window.api.showInFolder, result.videoPath) },
    ],
  });
}

let mode = 'capture';
let connection = 'usb';
/** Último feedback de conexão (não apagar ao só redesenhar a UI). */
let connFeedback = { text: '', state: '' };
let screenBehavior = 'keep'; // keep | default | off
let isActive = false;
let isPaused = false;
let isStarting = false;
let isFinalizing = false;
let isConnecting = false;
let sessionHadAudio = false;
/** Por que a sessão caiu; o aviso de arquivo salvo não pode apagar isso. */
let sessionError = '';
let sessionAudioSource = 'none';
let timerBaseElapsedMs = 0;
let timerStartedAt = null;
let timerInterval = null;

const IP_HOST_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;

const SCREEN_HINTS = {
  keep: 'Mantém a tela acesa durante a sessão.',
  default: 'O celular segue o tempo de tela padrão.',
  off: 'Apaga a tela do celular; a imagem continua no PC.',
};

const AUDIO_HINTS = {
  none: 'O vídeo fica sem som.',
  'pc-desktop': 'O som que toca no computador. Usa o OBS.',
  'pc-mic': 'O microfone do computador. Usa o OBS.',
  'pc-both': 'O som do computador e o microfone, juntos. Usa o OBS.',
  phone: 'O som que toca no celular. Não precisa do OBS.',
  'phone-mic': 'O som do celular e o microfone do computador. Usa o OBS.',
};

function setStateIcon(id, name) {
  const svg = document.getElementById(id);
  if (svg.dataset.icon === name) return;
  svg.dataset.icon = name;
  svg.firstElementChild.setAttribute('href', `#icon-${name}`);
}

/** O ícone diz o estado (ou o que o botão fará) sem depender do texto. */
function syncStateIcons() {
  const session = mode === 'record' ? 'record' : 'mirror';
  let state = isStarting ? 'busy' : 'ready';
  if (isActive) state = isPaused ? 'pause' : session;
  if (isFinalizing) state = 'busy';
  setStateIcon('statusIcon', state);
  setStateIcon('btnStartIcon', isStarting ? 'busy' : session);
  setStateIcon('btnPauseIcon', isPaused ? 'resume' : 'pause');
  setStateIcon('btnStopIcon', isFinalizing ? 'busy' : 'stop');
}

function connLabel() {
  return connection === 'wifi' ? 'Wi‑Fi' : 'USB';
}

function isPcAudio(audio) {
  return audio === 'pc-desktop' || audio === 'pc-mic' || audio === 'pc-both';
}

function usesObsAudio(audio) {
  return isPcAudio(audio) || audio === 'phone-mic';
}

function isKnownAudioSource(audio) {
  return audio === 'none' || audio === 'phone' || audio === 'phone-mic' || isPcAudio(audio);
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getDisplayElapsedMs() {
  let ms = timerBaseElapsedMs;
  if (isActive && !isPaused && timerStartedAt) {
    ms += Date.now() - timerStartedAt;
  }
  return ms;
}

function syncTimerDisplay() {
  const text = formatElapsed(getDisplayElapsedMs());
  // O relógio confere 5x por segundo, mas só redesenha quando o segundo muda.
  if (els.recClockTime && els.recClockTime.textContent !== text) els.recClockTime.textContent = text;
  if (els.recClock) {
    const showClock = isActive && mode === 'record';
    els.recClock.hidden = !showClock;
    els.recClock.classList.toggle('visible', showClock);
    els.recClock.classList.toggle('is-paused', !!isPaused);
  }
}

function startTimerTicker(elapsedMs = 0, running = true) {
  stopTimerTicker(false);
  timerBaseElapsedMs = Math.max(0, Number(elapsedMs) || 0);
  timerStartedAt = running ? Date.now() : null;
  syncTimerDisplay();
  if (running) {
    timerInterval = setInterval(syncTimerDisplay, 200);
  }
}

function pauseTimerTicker(elapsedMs) {
  timerBaseElapsedMs = elapsedMs != null ? Math.max(0, Number(elapsedMs) || 0) : getDisplayElapsedMs();
  timerStartedAt = null;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  syncTimerDisplay();
}

function stopTimerTicker(hideClock = true) {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerBaseElapsedMs = 0;
  timerStartedAt = null;
  if (els.recClockTime) els.recClockTime.textContent = '00:00:00';
  if (hideClock && els.recClock) {
    els.recClock.hidden = true;
    els.recClock.classList.remove('visible', 'is-paused');
  }
}

function getAudioSource() {
  const raw = els.audioSource?.value || 'pc-desktop';
  if (isKnownAudioSource(raw)) return raw;
  if (raw === 'pc') return 'pc-desktop';
  return els.useObsAudio?.checked ? 'pc-desktop' : 'none';
}

function updateSessionCopy() {
  const isRecord = mode === 'record';
  const audio = getAudioSource();

  if (els.modeHint) {
    els.modeHint.textContent = isRecord
      ? 'Mostra a tela do celular e salva um vídeo no PC.'
      : 'Mostra a tela do celular no PC, sem salvar arquivo.';
  }

  if (els.qualityTitle) {
    els.qualityTitle.textContent = isRecord ? 'Qualidade do arquivo' : 'Qualidade do espelho';
  }
  if (els.qualityHint) {
    els.qualityHint.textContent = isRecord
      ? 'Mais qualidade gera arquivos maiores.'
      : 'Vale só para a imagem na tela.';
  }

  if (els.hintText) {
    if (!isRecord) {
      els.hintText.textContent = `Capturar via ${connLabel()}: espelha a tela, sem arquivo.`;
    } else if (audio === 'pc-desktop') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo e som do computador.`;
    } else if (audio === 'pc-mic') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo e microfone do computador.`;
    } else if (audio === 'pc-both') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo, som do computador e microfone.`;
    } else if (audio === 'phone') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo e som do celular.`;
    } else if (audio === 'phone-mic') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo, som do celular e microfone do computador.`;
    } else {
      els.hintText.textContent = `Gravar via ${connLabel()}: só vídeo, sem som.`;
    }
  }

  if (!isActive && els.filePath && isRecord) {
    const current = els.filePath.textContent || '';
    const isResult = /^(Salvo:|Pronto:|Vídeo salvo|Próximo:)/.test(current);
    if (!isResult) {
      if (audio === 'pc-desktop') {
        els.filePath.textContent = 'Ao encerrar, o vídeo e o som são juntados num só arquivo.';
      } else if (audio === 'pc-mic') {
        els.filePath.textContent = 'Ao encerrar, o vídeo e o som são juntados num só arquivo.';
      } else if (audio === 'pc-both') {
        els.filePath.textContent = 'Ao encerrar, o vídeo e o som são juntados num só arquivo.';
      } else if (audio === 'phone-mic') {
        els.filePath.textContent = 'Ao encerrar, o vídeo e o som são juntados num só arquivo.';
      } else if (audio === 'phone') {
        els.filePath.textContent = 'Ao encerrar, o vídeo é salvo nesta pasta.';
      } else {
        els.filePath.textContent = 'Ao encerrar, o vídeo é salvo nesta pasta.';
      }
    }
  }

  if (!isActive && els.statusText) {
    els.statusText.textContent = isRecord ? 'Pronto para gravar' : 'Pronto para capturar';
  }
}

function normalizeWifiInput(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/[^0-9.:]/g, '');
}

function parseWifiAddress(raw) {
  const value = normalizeWifiInput(raw);
  if (!value) return { empty: true, valid: true, host: '', port: '5555', full: '' };

  const [host, portPart] = value.split(':');
  const octets = host.split('.');
  const octetsOk = octets.length === 4 && octets.every((o) => {
    if (!/^\d{1,3}$/.test(o)) return false;
    const n = Number(o);
    return n >= 0 && n <= 255;
  }) && IP_HOST_RE.test(host);

  let port = '5555';
  let portOk = true;
  if (portPart != null && portPart !== '') {
    portOk = /^\d{1,5}$/.test(portPart) && Number(portPart) >= 1 && Number(portPart) <= 65535;
    port = portPart;
  }

  const isValid = octetsOk && portOk;
  return {
    empty: false,
    valid: isValid,
    host,
    port,
    full: isValid ? `${host}:${port}` : value,
  };
}

function updateWifiFieldUI() {
  if (!els.wifiAddress) return;
  const parsed = parseWifiAddress(els.wifiAddress.value);
  const hasText = !!els.wifiAddress.value.trim();

  if (els.btnClearWifi) els.btnClearWifi.hidden = !hasText;
  if (els.wifiPortHint) {
    els.wifiPortHint.style.opacity = parsed.empty || els.wifiAddress.value.includes(':') ? '0.35' : '1';
  }
  if (!els.wifiShell || !els.wifiHint) return;

  els.wifiShell.classList.remove('is-invalid', 'is-valid');
  els.wifiHint.classList.remove('error', 'ok');
  els.wifiAddress.setAttribute('aria-invalid', 'false');

  if (parsed.empty) {
    els.wifiHint.textContent = 'Na primeira vez, conecte por USB com a depuração ativa para autorizar.';
    if (els.btnConnectWifi) els.btnConnectWifi.disabled = isActive || isConnecting;
    return;
  }

  if (!parsed.valid) {
    els.wifiShell.classList.add('is-invalid');
    els.wifiHint.classList.add('error');
    els.wifiAddress.setAttribute('aria-invalid', 'true');
    els.wifiHint.textContent = 'IP inválido. Use o formato 192.168.0.20';
    if (els.btnConnectWifi) els.btnConnectWifi.disabled = true;
    return;
  }

  els.wifiShell.classList.add('is-valid');
  els.wifiHint.classList.add('ok');
  els.wifiHint.textContent = `Pronto · conectará em ${parsed.full}`;
  if (els.btnConnectWifi) els.btnConnectWifi.disabled = isActive || isConnecting;
}

function getWifiAddressForApi() {
  const parsed = parseWifiAddress(els.wifiAddress.value);
  if (parsed.empty) return '';
  if (!parsed.valid) return els.wifiAddress.value.trim();
  return parsed.host;
}

function applyScreenBehaviorToCheckboxes() {
  els.stayAwake.checked = screenBehavior === 'keep';
  els.turnScreenOff.checked = screenBehavior === 'off';
}

function syncScreenBehaviorFromCheckboxes() {
  if (els.turnScreenOff.checked) screenBehavior = 'off';
  else if (els.stayAwake.checked) screenBehavior = 'keep';
  else screenBehavior = 'default';
}

function setScreenBehavior(next) {
  if (isActive) return;
  screenBehavior = next;
  applyScreenBehaviorToCheckboxes();
  syncScreenUI();
  window.api.saveSettings(getSettings());
}

function syncScreenUI() {
  const map = {
    keep: els.screenKeep,
    default: els.screenDefault,
    off: els.screenOff,
  };

  Object.entries(map).forEach(([key, btn]) => {
    if (!btn) return;
    const active = screenBehavior === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.disabled = isActive;
  });

  if (els.optionsHint) {
    els.optionsHint.classList.remove('warn');
    els.optionsHint.textContent = SCREEN_HINTS[screenBehavior] || '';
  }
}

function syncAudioUI() {
  const audio = getAudioSource();
  const pcSelected = isPcAudio(audio);
  const phoneSelected = audio === 'phone' || audio === 'phone-mic';

  const topMap = {
    none: els.audioOff,
    pc: els.audioPc,
    phone: els.audioPhone,
  };
  Object.entries(topMap).forEach(([key, btn]) => {
    if (!btn) return;
    const active = key === 'pc' ? pcSelected : key === 'phone' ? phoneSelected : audio === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.disabled = isActive;
  });

  if (els.pcAudioField) {
    els.pcAudioField.classList.toggle('hidden', !pcSelected || mode !== 'record');
  }

  if (els.phoneMicField) {
    els.phoneMicField.classList.toggle('hidden', !phoneSelected || mode !== 'record');
  }
  if (els.phoneMicAlso) {
    els.phoneMicAlso.checked = audio === 'phone-mic';
    els.phoneMicAlso.disabled = isActive;
  }

  const pcMap = {
    'pc-desktop': els.audioPcDesktop,
    'pc-mic': els.audioPcMic,
    'pc-both': els.audioPcBoth,
  };
  Object.entries(pcMap).forEach(([key, btn]) => {
    if (!btn) return;
    const active = audio === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.disabled = isActive;
  });

  if (els.audioSource) els.audioSource.value = audio;
  if (els.useObsAudio) els.useObsAudio.checked = usesObsAudio(audio);
  if (els.audioHint) els.audioHint.textContent = AUDIO_HINTS[audio] || '';
}

function setAudioMode(next) {
  if (isActive) return;
  let audio = next;
  if (next === 'pc') {
    const current = getAudioSource();
    audio = isPcAudio(current) ? current : 'pc-desktop';
  } else if (next === 'phone') {
    audio = els.phoneMicAlso?.checked ? 'phone-mic' : 'phone';
  } else if (!isKnownAudioSource(next)) {
    audio = next ? 'pc-desktop' : 'none';
  }
  if (els.audioSource) els.audioSource.value = audio;
  if (els.useObsAudio) els.useObsAudio.checked = usesObsAudio(audio);
  syncAudioUI();
  applyModeUI();
  window.api.saveSettings(getSettings());
}

function getSettings() {
  applyScreenBehaviorToCheckboxes();
  const audioSource = mode === 'record' ? getAudioSource() : 'none';
  return {
    mode,
    connection,
    wifiAddress: getWifiAddressForApi(),
    bitrate: els.bitrate.value,
    maxFps: els.maxFps.value,
    maxSize: els.maxSize.value,
    format: els.format.value,
    audioSource,
    useObsAudio: usesObsAudio(audioSource),
    stayAwake: screenBehavior === 'keep',
    turnScreenOff: screenBehavior === 'off',
  };
}

function setConnStatus(text, state = '') {
  if (!els.connStatus) return;
  const full = String(text || '');
  const compact = full.split('\n')[0].trim() || full;
  els.connStatus.textContent = compact;
  els.connStatus.title = full.includes('\n') ? full : '';
  els.connStatus.classList.remove('ok', 'error', 'busy');
  if (state) els.connStatus.classList.add(state);
  if (state === 'ok' || state === 'error' || state === 'busy') {
    connFeedback = { text: compact, state, detail: full };
  }
}

function idleConnHint(isWifi = connection === 'wifi') {
  return isWifi
    ? 'Wi‑Fi: informe o IP ou conecte com USB na 1ª vez'
    : 'USB pronto — usa o cabo com depuração ativa';
}

function applyModeUI() {
  const isRecord = mode === 'record';
  els.modeCapture.classList.toggle('active', !isRecord);
  els.modeRecord.classList.toggle('active', isRecord);
  els.modeCapture.setAttribute('aria-checked', (!isRecord).toString());
  els.modeRecord.setAttribute('aria-checked', isRecord.toString());

  document.querySelectorAll('.record-only').forEach((el) => {
    el.classList.toggle('hidden', !isRecord);
  });

  els.btnStartLabel.textContent = isRecord ? 'Iniciar gravação' : 'Iniciar captura';

  updateSessionCopy();
  syncAudioUI();
  syncScreenUI();
  syncStateIcons();
}

function applyConnectionUI({ preserveStatus = false } = {}) {
  const isWifi = connection === 'wifi';
  els.connUsb.classList.toggle('active', !isWifi);
  els.connWifi.classList.toggle('active', isWifi);
  els.connUsb.setAttribute('aria-checked', (!isWifi).toString());
  els.connWifi.setAttribute('aria-checked', isWifi.toString());

  document.querySelectorAll('.wifi-only').forEach((el) => {
    el.classList.toggle('hidden', !isWifi);
  });

  if (!isConnecting) {
    if (preserveStatus && (connFeedback.state === 'ok' || connFeedback.state === 'error')) {
      setConnStatus(connFeedback.detail || connFeedback.text, connFeedback.state);
    } else {
      setConnStatus(idleConnHint(isWifi));
    }
  }

  applyModeUI();
  updateWifiFieldUI();
}

function setControlsEnabled(enabled) {
  // Antes do bloqueio: estas duas liberam os próprios botões enquanto a sessão não está ativa.
  syncAudioUI();
  syncScreenUI();
  [
    els.modeCapture, els.modeRecord, els.connUsb, els.connWifi, els.wifiAddress,
    els.btnClearWifi, els.btnConnectWifi, els.bitrate, els.maxFps, els.maxSize, els.format,
    els.audioOff, els.audioPc, els.audioPhone, els.audioPcDesktop, els.audioPcMic, els.audioPcBoth,
    els.phoneMicAlso, els.btnFolder, els.screenKeep, els.screenDefault, els.screenOff,
  ].forEach((el) => {
    if (el) el.disabled = !enabled;
  });
  if (enabled) pumpThumbs();
}

/** Menus físicos — o popup nativo do Windows não herda o tema. */
function enhancePhysicalSelects() {
  const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

  document.querySelectorAll('select').forEach((select) => {
    if (select.dataset.phyEnhanced === '1') return;
    select.dataset.phyEnhanced = '1';
    select.classList.add('phy-select-native');
    select.setAttribute('tabindex', '-1');
    select.setAttribute('aria-hidden', 'true');

    const wrap = document.createElement('div');
    wrap.className = 'phy-select';
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'phy-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (select.id) trigger.id = `${select.id}Trigger`;
    if (select.title) trigger.title = select.title;
    if (select.hasAttribute('aria-label')) trigger.setAttribute('aria-description', select.getAttribute('aria-label'));
    trigger.innerHTML = '<span class="phy-select-value"></span><span class="phy-select-caret" aria-hidden="true"></span>';

    const valueEl = trigger.querySelector('.phy-select-value');
    const menu = document.createElement('div');
    menu.className = 'phy-select-menu';
    menu.setAttribute('role', 'listbox');
    document.body.appendChild(menu);

    function selectedOption() {
      return select.options[select.selectedIndex] || select.options[0];
    }

    function syncFromSelect() {
      const opt = selectedOption();
      valueEl.textContent = opt ? opt.textContent : '';
      if (menu.children.length !== select.options.length) buildOptions();
      menu.querySelectorAll('.phy-select-option').forEach((btn, i) => {
        btn.textContent = select.options[i].textContent;
        btn.disabled = select.options[i].disabled;
        btn.classList.toggle('is-selected', btn.dataset.value === select.value);
      });
      trigger.disabled = !!select.disabled;
    }

    function buildOptions() {
      menu.innerHTML = '';
      Array.from(select.options).forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'phy-select-option';
        btn.setAttribute('role', 'option');
        btn.dataset.value = opt.value;
        btn.textContent = opt.textContent;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          select.value = opt.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          syncFromSelect();
          closeMenu();
          trigger.focus();
        });
        menu.appendChild(btn);
      });
    }

    function positionMenu() {
      const r = trigger.getBoundingClientRect();
      const menuH = Math.min(300, window.innerHeight * 0.5);
      const spaceBelow = window.innerHeight - r.bottom - 8;
      const openUp = spaceBelow < Math.min(menuH, 160) && r.top > spaceBelow;

      menu.style.left = `${Math.round(r.left)}px`;
      menu.style.width = `${Math.round(r.width)}px`;
      menu.style.maxHeight = `${Math.round(menuH)}px`;

      if (openUp) {
        menu.style.top = 'auto';
        menu.style.bottom = `${Math.round(window.innerHeight - r.top + 6)}px`;
      } else {
        menu.style.bottom = 'auto';
        menu.style.top = `${Math.round(r.bottom + 6)}px`;
      }
    }

    function closeMenu() {
      wrap.classList.remove('is-open');
      menu.classList.remove('is-visible');
      trigger.setAttribute('aria-expanded', 'false');
    }

    function openMenu() {
      if (select.disabled || trigger.disabled) return;
      document.querySelectorAll('.phy-select.is-open').forEach((other) => {
        if (other !== wrap) other.dispatchEvent(new CustomEvent('phy-close'));
      });
      positionMenu();
      wrap.classList.add('is-open');
      menu.classList.add('is-visible');
      trigger.setAttribute('aria-expanded', 'true');
      const selected = menu.querySelector('.phy-select-option.is-selected');
      if (selected) selected.focus();
    }

    wrap.addEventListener('phy-close', closeMenu);

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (wrap.classList.contains('is-open')) closeMenu();
      else openMenu();
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
    });

    menu.addEventListener('keydown', (e) => {
      const options = Array.from(menu.querySelectorAll('.phy-select-option:not(:disabled)'));
      const idx = options.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
        trigger.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        options[Math.min(options.length - 1, idx + 1)]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        options[Math.max(0, idx - 1)]?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        document.activeElement?.click();
      }
    });

    Object.defineProperty(select, 'value', {
      configurable: true,
      get() { return valueDesc.get.call(this); },
      set(v) {
        valueDesc.set.call(this, v);
        syncFromSelect();
      },
    });

    const nativeDisabled = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'disabled');
    Object.defineProperty(select, 'disabled', {
      configurable: true,
      get() { return nativeDisabled.get.call(this); },
      set(v) {
        nativeDisabled.set.call(this, v);
        trigger.disabled = !!v;
        if (v) closeMenu();
      },
    });

    wrap.insertBefore(trigger, select);
    syncFromSelect();
    select._phySync = syncFromSelect;
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('.phy-select') || e.target.closest('.phy-select-menu')) return;
    document.querySelectorAll('.phy-select.is-open').forEach((wrap) => {
      wrap.dispatchEvent(new CustomEvent('phy-close'));
    });
  });

  window.addEventListener('resize', () => {
    document.querySelectorAll('.phy-select.is-open').forEach((wrap) => {
      wrap.dispatchEvent(new CustomEvent('phy-close'));
    });
  });

  document.querySelector('.panel')?.addEventListener('scroll', () => {
    document.querySelectorAll('.phy-select.is-open').forEach((wrap) => {
      wrap.dispatchEvent(new CustomEvent('phy-close'));
    });
  }, { passive: true });
}

enhancePhysicalSelects();

function setPauseButtonUI(paused) {
  if (!els.btnPause) return;
  if (els.btnPauseLabel) els.btnPauseLabel.textContent = paused ? 'Retomar' : 'Pausar';
}

function setFinalizeUI(phasePayload = {}) {
  isFinalizing = true;
  const phase = phasePayload.phase || 'stopping';
  const label = phasePayload.label
    || (phase === 'syncing'
      ? 'SINCRONIZANDO'
      : phase === 'joining'
        ? 'JUNTANDO PARTES'
        : 'ENCERRANDO');

  if (els.statusPill) {
    els.statusPill.classList.add('active', 'finalizing');
    els.statusPill.classList.remove('paused');
  }
  if (els.statusText) els.statusText.textContent = label;
  if (els.recClock && mode === 'record') {
    els.recClock.hidden = false;
    els.recClock.classList.add('visible');
    els.recClock.classList.remove('is-paused');
    if (els.recClockTime && phasePayload.finalDur != null) {
      const total = Math.max(0, Math.floor(Number(phasePayload.finalDur) || 0));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      els.recClockTime.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
  }

  if (els.btnPause) {
    els.btnPause.disabled = true;
    els.btnPause.classList.toggle('visible', mode === 'record');
  }
  if (els.btnStop) {
    els.btnStop.classList.add('visible');
    els.btnStop.disabled = true;
    if (phase === 'syncing') els.btnStopLabel.textContent = 'Sincronizando…';
    else if (phase === 'joining') els.btnStopLabel.textContent = 'Juntando…';
    else els.btnStopLabel.textContent = 'Encerrando…';
  }
  if (els.btnStart) els.btnStart.style.display = 'none';
  syncStateIcons();

  if (els.filePath) {
    els.filePath.classList.remove('is-ok', 'is-warn');
    els.filePath.textContent = phasePayload.message
      || (phase === 'syncing'
        ? 'Sincronizando sem cortar vídeo nem áudio…'
        : phase === 'joining'
          ? 'Juntando as partes da gravação…'
          : 'Encerrando a captura…');
  }
}

function applyStopResult(result = {}) {
  isFinalizing = false;
  setActiveState(false);
  if (els.filePath) {
    els.filePath.classList.remove('is-ok', 'is-warn');
    if (result.videoPath) {
      els.filePath.textContent = `Salvo: ${result.videoPath}`;
      els.filePath.classList.add(result.mergeOk === false ? 'is-warn' : 'is-ok');
      showSavedNotice(result);
    } else {
      els.filePath.textContent = result.message || 'Captura encerrada';
    }
  }
  if (els.statusText && result.mergeOk === false) {
    els.statusText.textContent = 'Salvo sem sincronizar o áudio';
  } else if (els.statusText && result.synced) {
    els.statusText.textContent = 'Gravação salva';
  }
  if (els.hintText && result.message) {
    els.hintText.textContent = result.message;
  }
}

function setActiveState(active, info = {}) {
  isActive = active;
  isPaused = !!(active && info.isPaused);
  if (!active) isFinalizing = false;
  setControlsEnabled(!active && !isFinalizing);

  if (active) {
    sessionError = '';
    if (els.hintText) els.hintText.textContent = 'Ajustes bloqueados até encerrar a sessão.';
    els.statusPill.classList.add('active');
    els.statusPill.classList.toggle('paused', isPaused);
    els.statusPill.classList.remove('finalizing');
    if (mode === 'record') {
      let label = 'GRAVANDO';
      if (isPaused) label = 'PAUSADO';
      else if (sessionAudioSource === 'pc-desktop') label = 'GRAVANDO · INTERNO';
      else if (sessionAudioSource === 'pc-mic') label = 'GRAVANDO · MIC';
      else if (sessionAudioSource === 'pc-both') label = 'GRAVANDO · AMBOS';
      else if (sessionAudioSource === 'phone-mic') label = 'GRAVANDO · CEL+MIC';
      else if (sessionAudioSource === 'phone') label = 'GRAVANDO · CELULAR';
      els.statusText.textContent = label;
    } else {
      els.statusText.textContent = 'CAPTURANDO';
    }
    els.btnStart.style.display = 'none';
    if (els.btnPause) {
      const showPause = mode === 'record';
      els.btnPause.classList.toggle('visible', showPause);
      els.btnPause.disabled = false;
      setPauseButtonUI(isPaused);
    }
    els.btnStop.classList.add('visible');
    els.btnStop.disabled = false;
    els.btnStopLabel.textContent = 'Encerrar';
    syncStateIcons();

    if (mode === 'record') {
      if (isPaused) {
        pauseTimerTicker(info.elapsedMs != null ? info.elapsedMs : getDisplayElapsedMs());
      } else {
        startTimerTicker(info.elapsedMs || 0, true);
      }
    } else {
      stopTimerTicker();
    }

    if (els.filePath) {
      els.filePath.classList.remove('is-ok', 'is-warn');
      if (info.videoPath) {
        els.filePath.textContent = info.videoPath;
      } else if (mode === 'capture') {
        els.filePath.textContent = 'Espelhamento ativo (sem arquivo)';
    } else if (isPaused) {
      els.filePath.textContent = 'Pausado — espelho mantido. Retomar ou Encerrar';
    } else if (sessionAudioSource === 'pc-desktop') {
        els.filePath.textContent = 'Gravando vídeo + áudio interno do PC…';
      } else if (sessionAudioSource === 'pc-mic') {
        els.filePath.textContent = 'Gravando vídeo + microfone do PC…';
      } else if (sessionAudioSource === 'pc-both') {
        els.filePath.textContent = 'Gravando vídeo + interno e microfone…';
      } else if (sessionAudioSource === 'phone-mic') {
        els.filePath.textContent = 'Gravando vídeo + celular + microfone…';
      } else if (sessionAudioSource === 'phone') {
        els.filePath.textContent = 'Gravando vídeo + áudio do celular…';
      } else {
        els.filePath.textContent = 'Gravando só vídeo…';
      }
    }
  } else {
    sessionHadAudio = false;
    sessionAudioSource = 'none';
    isPaused = false;
    stopTimerTicker();
    els.statusPill.classList.remove('active', 'paused', 'finalizing');
    els.btnStart.style.display = 'flex';
    els.btnStart.disabled = false;
    if (els.btnPause) {
      els.btnPause.classList.remove('visible');
      els.btnPause.disabled = false;
      setPauseButtonUI(false);
    }
    els.btnStop.classList.remove('visible');
    applyModeUI();
  }
}

els.modeCapture.addEventListener('click', () => {
  if (isActive) return;
  mode = 'capture';
  applyModeUI();
  window.api.saveSettings(getSettings());
});

els.modeRecord.addEventListener('click', () => {
  if (isActive) return;
  mode = 'record';
  applyModeUI();
  window.api.saveSettings(getSettings());
});

async function switchConnection(next) {
  if (isActive || isConnecting) return;

  if (next === 'wifi') {
    const parsed = parseWifiAddress(els.wifiAddress.value);
    if (!parsed.empty && !parsed.valid) {
      updateWifiFieldUI();
      connection = 'wifi';
      applyConnectionUI();
      els.wifiAddress.focus();
      return;
    }
  }

  connection = next;
  connFeedback = { text: '', state: '' };
  applyConnectionUI();
  isConnecting = true;
  setControlsEnabled(false);
  setConnStatus(
    next === 'wifi' ? 'Ativando conexão Wi‑Fi…' : 'Ativando conexão USB…',
    'busy'
  );

  els.btnStart.disabled = true;
  const result = await settle(window.api.activateConnection({
    connection: next,
    wifiAddress: getWifiAddressForApi(),
  }));

  isConnecting = false;
  els.btnStart.disabled = false;
  window.api.saveSettings(getSettings());

  if (result.wifiAddress && els.wifiAddress) {
    const parsed = parseWifiAddress(result.wifiAddress);
    els.wifiAddress.value = parsed.valid && !parsed.empty ? parsed.host : String(result.wifiAddress).replace(/:\d+$/, '');
  }

  setControlsEnabled(!isActive);
  applyConnectionUI({ preserveStatus: true });
  updateWifiFieldUI();

  if (result.success) {
    const msg = result.message || (next === 'wifi' ? 'Wi‑Fi conectado' : 'USB ativo');
    setConnStatus(msg, 'ok');
  } else {
    setConnStatus(result.message || 'Falha na conexão', 'error');
  }
}

els.connUsb.addEventListener('click', () => switchConnection('usb'));
els.connWifi.addEventListener('click', () => switchConnection('wifi'));

[els.screenKeep, els.screenDefault, els.screenOff].forEach((btn) => {
  if (!btn) return;
  btn.addEventListener('click', () => setScreenBehavior(btn.dataset.screen));
});

if (els.wifiAddress) {
  els.wifiAddress.addEventListener('input', () => {
    const caret = els.wifiAddress.selectionStart;
    const before = els.wifiAddress.value;
    const cleaned = normalizeWifiInput(before);
    if (cleaned !== before) {
      els.wifiAddress.value = cleaned;
      const nextCaret = Math.max(0, (caret || 0) - (before.length - cleaned.length));
      try { els.wifiAddress.setSelectionRange(nextCaret, nextCaret); } catch (_) {}
    }
    updateWifiFieldUI();
  });

  els.wifiAddress.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text');
    const cleaned = normalizeWifiInput(text);
    const start = els.wifiAddress.selectionStart || 0;
    const end = els.wifiAddress.selectionEnd || 0;
    const value = els.wifiAddress.value;
    els.wifiAddress.value = normalizeWifiInput(value.slice(0, start) + cleaned + value.slice(end));
    updateWifiFieldUI();
  });

  els.wifiAddress.addEventListener('blur', () => {
    const parsed = parseWifiAddress(els.wifiAddress.value);
    if (parsed.valid && !parsed.empty) els.wifiAddress.value = parsed.host;
    updateWifiFieldUI();
    window.api.saveSettings(getSettings());
  });

  els.wifiAddress.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (els.btnConnectWifi && !els.btnConnectWifi.disabled) els.btnConnectWifi.click();
    }
  });
}

if (els.btnClearWifi) {
  els.btnClearWifi.addEventListener('click', () => {
    els.wifiAddress.value = '';
    updateWifiFieldUI();
    els.wifiAddress.focus();
    window.api.saveSettings(getSettings());
  });
}

if (els.btnConnectWifi) {
  els.btnConnectWifi.addEventListener('click', async () => {
    const parsed = parseWifiAddress(els.wifiAddress.value);
    if (!parsed.empty && !parsed.valid) {
      updateWifiFieldUI();
      els.wifiAddress.focus();
      return;
    }
    await switchConnection('wifi');
  });
}

['bitrate', 'maxFps', 'maxSize', 'format'].forEach((id) => {
  els[id].addEventListener('change', () => window.api.saveSettings(getSettings()));
});

if (els.audioOff) els.audioOff.addEventListener('click', () => setAudioMode('none'));
if (els.audioPc) els.audioPc.addEventListener('click', () => setAudioMode('pc'));
if (els.audioPhone) els.audioPhone.addEventListener('click', () => setAudioMode('phone'));
if (els.audioPcDesktop) els.audioPcDesktop.addEventListener('click', () => setAudioMode('pc-desktop'));
if (els.audioPcMic) els.audioPcMic.addEventListener('click', () => setAudioMode('pc-mic'));
if (els.audioPcBoth) els.audioPcBoth.addEventListener('click', () => setAudioMode('pc-both'));
if (els.phoneMicAlso) {
  els.phoneMicAlso.addEventListener('change', () => {
    if (isActive) return;
    const current = getAudioSource();
    if (current === 'phone' || current === 'phone-mic') {
      setAudioMode(els.phoneMicAlso.checked ? 'phone-mic' : 'phone');
    }
  });
}

els.btnFolder.addEventListener('click', async () => {
  const result = await window.api.chooseFolder();
  if (result) {
    els.recordDir.value = result.dir;
    els.recordDir.title = result.dir;
    els.filePath.textContent = 'Próximo: ' + result.preview;
  }
});

function normalizeSessionAudio(audioSource, useObsAudio) {
  if (
    audioSource === 'none'
    || audioSource === 'pc-desktop'
    || audioSource === 'pc-mic'
    || audioSource === 'pc-both'
    || audioSource === 'phone'
    || audioSource === 'phone-mic'
  ) {
    return audioSource;
  }
  if (audioSource === 'pc') return 'pc-desktop';
  if (typeof useObsAudio === 'boolean') return useObsAudio ? 'pc-desktop' : 'none';
  return 'none';
}

els.btnStart.addEventListener('click', async () => {
  if (connection === 'wifi') {
    const parsed = parseWifiAddress(els.wifiAddress.value);
    if (!parsed.empty && !parsed.valid) {
      updateWifiFieldUI();
      els.wifiAddress.focus();
      return;
    }
  }

  hideNotice();
  els.btnStart.disabled = true;
  isStarting = true;
  els.btnStartLabel.textContent = 'Iniciando…';
  els.statusText.textContent = 'Iniciando…';
  syncStateIcons();

  const settings = getSettings();
  sessionAudioSource = settings.mode === 'record' ? settings.audioSource : 'none';
  sessionHadAudio = usesObsAudio(sessionAudioSource);
  setControlsEnabled(false);
  const result = await settle(window.api.startRecording(settings));
  isStarting = false;

  if (result.success) {
    setActiveState(true, result);
  } else {
    sessionHadAudio = false;
    sessionAudioSource = 'none';
    showErrorNotice(result.message, 'Não foi possível iniciar.', [
      { label: 'Tentar de novo', run: () => pressIfAvailable(els.btnStart) },
    ]);
    els.btnStart.disabled = false;
    setControlsEnabled(true);
    applyModeUI();
  }
});

if (els.btnPause) {
  els.btnPause.addEventListener('click', async () => {
    if (!isActive || mode !== 'record') return;
    els.btnPause.disabled = true;
    try {
      if (isPaused) {
        els.btnPauseLabel.textContent = 'Retomando…';
        const result = await window.api.resumeRecording();
        if (result.success) {
          setActiveState(true, { ...result, isPaused: false });
        } else {
          showErrorNotice(result.message, 'Falha ao retomar');
          setPauseButtonUI(true);
        }
      } else {
        els.btnPauseLabel.textContent = 'Pausando…';
        const result = await window.api.pauseRecording();
        if (result.success) {
          setActiveState(true, { ...result, isPaused: true });
        } else {
          showErrorNotice(result.message, 'Falha ao pausar');
          setPauseButtonUI(false);
        }
      }
    } catch (err) {
      showErrorNotice(err?.message, 'Falha ao pausar ou retomar');
    }
    els.btnPause.disabled = false;
  });
}

els.btnStop.addEventListener('click', async () => {
  els.btnStop.disabled = true;
  if (els.btnPause) els.btnPause.disabled = true;
  setFinalizeUI({
    phase: 'stopping',
    label: 'ENCERRANDO',
    message: usesObsAudio(sessionAudioSource)
      ? 'Encerrando — o áudio será sincronizado a seguir…'
      : 'Encerrando e salvando…',
    needsAudioSync: usesObsAudio(sessionAudioSource),
  });

  const result = await settle(window.api.stopRecording());

  if (result.success) {
    applyStopResult(result);
  } else {
    showErrorNotice(result.message, 'Falha ao encerrar.');
    isFinalizing = false;
    if (isActive) {
      setActiveState(true, { isPaused, elapsedMs: getDisplayElapsedMs(), videoPath: els.filePath?.textContent });
    } else {
      setActiveState(false);
    }
  }

  els.btnStop.disabled = false;
  if (els.btnPause) els.btnPause.disabled = false;
  els.btnStopLabel.textContent = 'Encerrar';
});

window.api.onRecordingStarted((data) => {
  if (data.mode) mode = data.mode;
  sessionAudioSource = normalizeSessionAudio(data.audioSource, data.useObsAudio)
    || (sessionHadAudio ? sessionAudioSource : (mode === 'record' ? getAudioSource() : 'none'));
  if (!isKnownAudioSource(sessionAudioSource)) {
    sessionAudioSource = mode === 'record' ? getAudioSource() : 'none';
  }
  sessionHadAudio = usesObsAudio(sessionAudioSource);
  isFinalizing = false;
  setActiveState(true, { ...data, isPaused: false });
});

if (window.api.onRecordingPaused) {
  window.api.onRecordingPaused((data) => {
    setActiveState(true, { ...data, isPaused: true });
  });
}

if (window.api.onRecordingResumed) {
  window.api.onRecordingResumed((data) => {
    setActiveState(true, { ...data, isPaused: false });
  });
}

if (window.api.onRecordingFinalize) {
  window.api.onRecordingFinalize((data) => {
    setFinalizeUI(data || {});
  });
}

window.api.onRecordingStopped((data) => {
  // Resultado final: se o click local já aplicou via await, ainda é idempotente.
  if (data && (data.videoPath || data.message)) {
    applyStopResult(data);
  } else {
    isFinalizing = false;
    setActiveState(false);
  }
});

window.api.onRecordingError((msg) => {
  sessionError = String(msg || 'A sessão foi interrompida.');
  showErrorNotice(msg, 'A sessão foi interrompida.');
  isFinalizing = false;
  setActiveState(false);
});

if (window.api.onStatusText) {
  window.api.onStatusText((text) => {
    if (els.statusText && text) els.statusText.textContent = text;
    if (els.btnStartLabel && !isActive && text) els.btnStartLabel.textContent = text;
  });
}

els.btnCopyRemote.addEventListener('click', async () => {
  const url = els.remoteUrl.textContent;
  if (!url || url.includes('…') || url.includes('falhou') || url.includes('indisponível')) return;
  try {
    await navigator.clipboard.writeText(url);
    els.btnCopyRemote.textContent = 'Copiado!';
    setTimeout(() => { els.btnCopyRemote.textContent = 'Copiar link'; }, 1500);
  } catch (_) {
    els.btnCopyRemote.textContent = 'Selecione o link';
  }
});

const RELEASES_URL = 'https://github.com/clevencode/clevenrec/releases';
let updateUiState = { currentVersion: '—' };

function renderUpdateUI(state = {}) {
  updateUiState = { ...updateUiState, ...state };
  const current = updateUiState.currentVersion || '—';
  const available = updateUiState.version && updateUiState.version !== current ? updateUiState.version : null;
  els.updateVersion.textContent = available
    ? `Versão ${current} → ${available}`
    : `Versão ${current}`;

  if (updateUiState.message) {
    els.updateStatus.textContent = updateUiState.message;
  }

  const isDownloading = updateUiState.status === 'downloading';
  els.updateProgress.classList.toggle('is-visible', isDownloading);
  if (isDownloading) {
    els.updateProgressBar.style.width = `${updateUiState.percent || 0}%`;
  } else {
    els.updateProgressBar.style.width = '0%';
  }

  const canInstall = updateUiState.status === 'downloaded';
  els.btnInstallUpdate.classList.toggle('is-visible', canInstall);
  setNavBadge('updates', canInstall || available ? '●' : '', 'Atualização disponível');

  const isBusy = updateUiState.status === 'checking' || updateUiState.status === 'downloading';
  els.btnCheckUpdate.disabled = isBusy;
  els.btnCheckUpdate.textContent = isBusy ? 'Verificando…' : 'Verificar';
}

if (window.api.onUpdateStatus) {
  window.api.onUpdateStatus((state) => renderUpdateUI(state));
}

els.btnCheckUpdate.addEventListener('click', async () => {
  renderUpdateUI({ status: 'checking', message: 'Verificando atualizações…' });
  try {
    const result = await window.api.checkForUpdates();
    if (result?.status) renderUpdateUI(result.status);
  } catch (error) {
    renderUpdateUI({
      status: 'error',
      message: error?.message || 'Falha ao verificar atualização.',
    });
  }
});

els.btnInstallUpdate.addEventListener('click', async () => {
  els.btnInstallUpdate.disabled = true;
  els.btnInstallUpdate.textContent = 'Reiniciando…';
  try {
    const result = await window.api.installUpdate();
    if (result && !result.success) throw new Error(result.message);
  } catch (error) {
    els.updateStatus.textContent = error?.message || 'Falha ao instalar atualização.';
    els.btnInstallUpdate.disabled = false;
    els.btnInstallUpdate.textContent = 'Instalar e reiniciar';
  }
});

els.btnOpenReleases.addEventListener('click', () => {
  window.api.openExternal(RELEASES_URL);
});

let mediaServerInfo = null;
let remoteServerUrl = null;

function qrCodeUrl(data, size = 160) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}

els.remoteQr.addEventListener('error', () => {
  // O QR vem de um serviço online: sem internet, o link continua a funcionar na rede local.
  if (!els.remoteQr.getAttribute('src')) return;
  els.remoteQr.hidden = true;
  setRemoteFeedback('QR indisponível sem internet. Digite o link acima no celular.', 'error');
});
els.remoteQr.addEventListener('load', () => {
  els.remoteQr.hidden = false;
});

function syncOpenServerButton() {
  if (!els.btnOpenMediaServer) return;
  els.btnOpenMediaServer.hidden = !(remoteServerUrl || mediaServerInfo?.mobileUrl || mediaServerInfo?.browseUrl);
}

function showRemoteInfo(info) {
  const url = info?.primaryUrl || (info?.urls && info.urls[0]);
  if (!url) {
    remoteServerUrl = null;
    els.remoteUrl.textContent = 'Servidor remoto indisponível';
    els.remoteQr.removeAttribute('src');
    syncOpenServerButton();
    return;
  }
  remoteServerUrl = url;
  els.remoteUrl.textContent = url;
  els.remoteQr.src = qrCodeUrl(url, 160);
  syncOpenServerButton();
}

window.api.getStatus().then((status) => {
  if (status.recordDir) els.recordDir.value = els.recordDir.title = status.recordDir;
  if (status.settings) {
    const s = status.settings;
    mode = s.mode || 'capture';
    connection = s.connection || 'usb';
    if (s.wifiAddress) els.wifiAddress.value = s.wifiAddress;
    if (s.bitrate) els.bitrate.value = s.bitrate;
    if (s.maxFps) els.maxFps.value = s.maxFps;
    if (s.maxSize) els.maxSize.value = s.maxSize;
    if (s.format) els.format.value = s.format;
    const audio = (
      s.audioSource === 'none'
      || s.audioSource === 'pc-desktop'
      || s.audioSource === 'pc-mic'
      || s.audioSource === 'pc-both'
      || s.audioSource === 'phone'
      || s.audioSource === 'phone-mic'
    )
      ? s.audioSource
      : (s.audioSource === 'pc'
        ? 'pc-desktop'
        : (s.useObsAudio === false ? 'none' : 'pc-desktop'));
    if (els.audioSource) els.audioSource.value = audio;
    els.useObsAudio.checked = usesObsAudio(audio);
    els.stayAwake.checked = s.stayAwake !== false;
    els.turnScreenOff.checked = !!s.turnScreenOff;
    if (els.stayAwake.checked && els.turnScreenOff.checked) {
      els.turnScreenOff.checked = false;
    }
    syncScreenBehaviorFromCheckboxes();
  }
  applyConnectionUI();
  syncScreenUI();
  updateWifiFieldUI();
  if (status.isRecording) {
    sessionAudioSource = normalizeSessionAudio(status.audioSource, status.useObsAudio);
    sessionHadAudio = usesObsAudio(sessionAudioSource);
    if (status.mode) mode = status.mode;
    setActiveState(true, {
      videoPath: status.videoPath,
      isPaused: !!status.isPaused,
      elapsedMs: status.elapsedMs || 0,
    });
  } else if (status.isFinalizing) {
    sessionAudioSource = normalizeSessionAudio(status.audioSource, status.useObsAudio);
    sessionHadAudio = usesObsAudio(sessionAudioSource);
    if (status.mode) mode = status.mode;
    setFinalizeUI({
      phase: status.finalizePhase || 'stopping',
      needsAudioSync: usesObsAudio(sessionAudioSource),
    });
  }
  if (status.remote) showRemoteInfo(status.remote);
});

setTimeout(() => {
  window.api.getRemoteInfo().then(showRemoteInfo).catch(() => {});
}, 800);

Promise.all([
  window.api.getAppVersion().catch(() => null),
  window.api.getUpdateStatus().catch(() => null),
]).then(([version, status]) => {
  renderUpdateUI({
    ...(status || {}),
    currentVersion: version || status?.currentVersion || '—',
  });
});

/* —— Transferência PC ↔ celular (painel direito) —— */
let transferSelected = null;
let transferBusy = false;
let transferCanceling = false;
let transferEntries = [];
const DOWNLOAD_ROOT = '/sdcard/Download';
/** O caminho começa na raiz real do celular; Download é só a pasta em que a app abre. */
const INTERNAL_ROOT = { id: 'internal', label: 'Armazenamento interno', path: '/sdcard', aliases: ['/storage/emulated/0'] };
let transferRoots = [INTERNAL_ROOT];
let transferRootId = INTERNAL_ROOT.id;
let lastPhonePath = DOWNLOAD_ROOT;
let transferCurrentPath = DOWNLOAD_ROOT;
let transferCategory = 'all';
let transferPreviewToken = 0;
/** 'phone' | 'pc' */
let filesSource = 'phone';
let pcRoots = [];
let pcRootId = '';
let pcCurrentPath = '';

const TRANSFER_CAT_ORDER = ['folders', 'images', 'videos', 'audio', 'docs', 'other'];
const TRANSFER_CAT_LABELS = {
  folders: 'Pastas',
  images: 'Imagens',
  videos: 'Vídeos',
  audio: 'Áudio',
  docs: 'Documentos',
  other: 'Outros',
};

const TRANSFER_CAT_ICONS = {
  folders: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M1.8 4.2a1 1 0 0 1 1-1h3.4l1.6 1.7h5.4a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H2.8a1 1 0 0 1-1-1z" fill="currentColor"/></svg>',
  images: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1"/><circle cx="5.3" cy="6.2" r="1.1"/><path d="m2 11.6 3.6-3 2.5 2 2.4-2.3 3.5 3.1"/></svg>',
  videos: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1"/><path d="m6.6 5.8 3.8 2.2-3.8 2.2z" fill="currentColor"/></svg>',
  audio: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M6 12V3.6l7-1.2v8.4"/><circle cx="4.3" cy="12" r="1.7"/><circle cx="11.3" cy="10.8" r="1.7"/></svg>',
  docs: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 1.8h6l3 3v9.4h-9z"/><path d="M5.8 7.5h4.4M5.8 10.2h4.4"/></svg>',
  other: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 1.8h6l3 3v9.4h-9z"/><path d="M9.3 2v3h3"/></svg>',
};

const TRANSFER_EXT = {
  images: new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'heif', 'svg', 'tif', 'tiff', 'raw', 'dng']),
  videos: new Set(['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm', '3gp', 'm4v', 'flv', 'ts', 'mpeg', 'mpg']),
  audio: new Set(['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma', 'opus', 'amr']),
  docs: new Set([
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'odt', 'ods', 'odp',
    'csv', 'json', 'xml', 'md', 'epub', 'pages', 'numbers', 'key', 'log',
  ]),
};

const PREVIEWABLE_EXT = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg',
  'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus',
  'mp4', 'webm', 'mkv', 'mov', '3gp', 'm4v',
  'pdf',
  'txt', 'md', 'json', 'xml', 'csv', 'log',
]);

function setTransferHint(text, tone = '') {
  if (!els.transferHint) return;
  els.transferHint.textContent = text || '';
  els.transferHint.classList.remove('is-ok', 'is-warn', 'is-error');
  if (tone === 'ok' || tone === 'warn' || tone === 'error') {
    els.transferHint.classList.add(`is-${tone}`);
  }
}

function defaultTransferHint() {
  if (transferPicked.size) return `Selecionado: ${describePicked()}`;
  const shown = transferRows().length;
  const total = transferEntries.length;
  if (!total) return '';
  const count = shown < total ? `${shown} de ${total} itens` : plural(total, 'item', 'itens');
  return filesSource === 'pc' ? count : `${count} · arraste arquivos para a lista para enviar`;
}

function entryFullPath(entry, currentPath) {
  if (filesSource === 'pc' && entry?.path) return entry.path;
  return joinRemote(currentPath, entry.name);
}

function normalizeLocalPath(p) {
  return String(p || '').replace(/[\\/]+$/, '') || '';
}

function getActivePcRoot() {
  return pcRoots.find((r) => r.id === pcRootId) || pcRoots[0] || null;
}

function isPcRootPath(pathValue) {
  const p = normalizeLocalPath(pathValue);
  return pcRoots.some((r) => normalizeLocalPath(r.path) === p);
}

function pcBreadcrumb(pathValue) {
  const p = normalizeLocalPath(pathValue);
  const root = pcRoots.find((r) => {
    const base = normalizeLocalPath(r.path);
    return p === base || p.toLowerCase().startsWith(`${base.toLowerCase()}\\`)
      || p.toLowerCase().startsWith(`${base.toLowerCase()}/`);
  }) || getActivePcRoot();
  if (!root) return p || 'PC';
  const base = normalizeLocalPath(root.path);
  if (p.toLowerCase() === base.toLowerCase()) return root.label;
  const rest = p.slice(base.length).replace(/^[\\/]+/, '');
  return rest ? `${root.label} / ${rest.split(/[\\/]/).join(' / ')}` : root.label;
}

function syncFilesSourceButtons() {
  if (!els.transferSource) return;
  els.transferSource.querySelectorAll('[data-source]').forEach((btn) => {
    const src = btn.getAttribute('data-source');
    const active = src === filesSource;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  syncOpenServerButton();
  if (els.transferPanel) {
    els.transferPanel.classList.toggle('is-pc-source', filesSource === 'pc');
  }
  const brandSub = els.transferPanel?.querySelector('.brand-sub');
  if (brandSub) {
    brandSub.textContent = filesSource === 'pc' ? 'Mídia do computador' : 'PC ↔ celular';
  }
  if (els.transferList) {
    els.transferList.setAttribute(
      'aria-label',
      filesSource === 'pc' ? 'Itens no PC' : 'Itens no celular',
    );
  }
}

function rebuildPcRootButtons() {
  if (!els.transferRoots) return;
  els.transferRoots.innerHTML = '';
  if (!pcRoots.length) {
    const empty = document.createElement('span');
    empty.className = 'transfer-empty';
    empty.textContent = 'Sem pastas do PC';
    empty.style.fontSize = '11px';
    empty.style.opacity = '0.7';
    els.transferRoots.appendChild(empty);
    return;
  }
  pcRoots.forEach((root) => {
    const btn = document.createElement('button');
    btn.className = 'btn-ghost';
    btn.type = 'button';
    btn.dataset.root = root.id;
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = root.label;
    btn.title = root.path;
    btn.addEventListener('click', () => switchPcRoot(root.id));
    els.transferRoots.appendChild(btn);
  });
  syncTransferRootButtons();
}

function rebuildPhoneRootButtons() {
  if (!els.transferRoots) return;
  els.transferRoots.innerHTML = `
    <button class="btn-ghost is-active" type="button" data-root="internal" aria-pressed="true">Interno</button>
    <button class="btn-ghost" type="button" data-root="sd" aria-pressed="false" disabled title="Sem cartão SD detectado">Cartão SD</button>
  `;
  els.transferRoots.querySelectorAll('[data-root]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTransferRoot(btn.getAttribute('data-root'));
    });
  });
  syncTransferRootButtons();
}

async function refreshPcRoots() {
  if (!window.api.pcRoots) return;
  try {
    const result = await window.api.pcRoots();
    if (!result?.success || !Array.isArray(result.roots)) return;
    pcRoots = result.roots;
    if (result.mediaServer) mediaServerInfo = result.mediaServer;
    if (!pcRoots.some((r) => r.id === pcRootId)) {
      pcRootId = pcRoots[0]?.id || '';
      pcCurrentPath = pcRoots[0]?.path || '';
    }
    if (filesSource === 'pc') rebuildPcRootButtons();
    syncFilesSourceButtons();
  } catch {
    // mantém cache
  }
}

async function switchPcRoot(rootId) {
  if (transferBusy) return;
  const next = pcRoots.find((r) => r.id === rootId);
  if (!next) return;
  pcRootId = next.id;
  pcCurrentPath = next.path;
  if (els.transferPath) els.transferPath.value = next.path;
  syncTransferNav();
  await refreshTransferList({ force: true });
}

async function switchFilesSource(next, path = '') {
  if (transferBusy) return;
  if (next !== 'phone' && next !== 'pc') return;
  if (filesSource === next) return;
  filesSource = next;
  transferEntries = [];
  resetTransferFilters();
  setListContent([]);
  clearTransferPick({ skipHint: true });
  syncFilesSourceButtons();
  if (filesSource === 'pc') {
    await refreshPcRoots();
    rebuildPcRootButtons();
    const root = getActivePcRoot();
    if (root) {
      pcRootId = root.id;
      pcCurrentPath = root.path;
      if (els.transferPath) els.transferPath.value = root.path;
    }
    if (path) {
      pcCurrentPath = path;
      els.transferPath.value = path;
    }
    if (els.transferDevice) {
      els.transferDevice.textContent = mediaServerInfo?.browseUrl
        ? `servidor :${mediaServerInfo.port || 8788}`
        : 'PC local';
    }
  } else {
    rebuildPhoneRootButtons();
    if (els.transferPath) els.transferPath.value = path || lastPhonePath;
    transferCurrentPath = els.transferPath?.value || DOWNLOAD_ROOT;
  }
  syncTransferNav();
  await refreshTransferList({ force: true });
}

function setTransferProgress(payload = {}) {
  const root = els.transferProgress;
  if (!root) return;

  const active = payload.active !== false;
  if (!active) {
    root.classList.remove('is-visible', 'is-indeterminate', 'is-canceling', 'is-done');
    root.setAttribute('aria-hidden', 'true');
    setNavBadge('files', '');
    if (els.transferProgressBar) els.transferProgressBar.style.width = '0%';
    if (els.transferProgressPct) els.transferProgressPct.textContent = '0%';
    if (els.transferProgressTrack) els.transferProgressTrack.setAttribute('aria-valuenow', '0');
    if (els.transferProgressEta) els.transferProgressEta.textContent = '';
    if (els.btnTransferCancel) {
      els.btnTransferCancel.disabled = true;
      els.btnTransferCancel.hidden = true;
      els.btnTransferCancel.textContent = 'Cancelar';
    }
    return;
  }

  // Depois de pedir cancelamento, ignora updates de progresso “normais”.
  if (transferCanceling && payload.status !== 'canceling' && !payload.canceled) {
    return;
  }

  const status = payload.status
    || (payload.canceled ? 'canceled' : (Number(payload.percent) >= 100 ? 'done' : 'running'));
  const canceling = status === 'canceling' || !!transferCanceling;
  const indeterminate = canceling ? true : !!payload.indeterminate;
  const percent = Math.max(0, Math.min(100, Math.round(Number(payload.percent) || 0)));
  const label = canceling
    ? 'Cancelando…'
    : (payload.label
      || (payload.name
        ? `${payload.phase === 'pull' ? 'Baixando' : 'Enviando'}: ${payload.name}`
        : 'Transferindo…'));
  const canCancel = !canceling && status === 'running' && percent < 100 && payload.canCancel !== false;
  const etaText = canceling
    ? 'Interrompendo a transferência'
    : (status === 'done' ? '' : (payload.etaLabel || ''));

  root.classList.add('is-visible');
  setNavBadge('files', indeterminate ? '…' : `${percent}%`, 'Transferência em curso');
  root.classList.toggle('is-indeterminate', indeterminate);
  root.classList.toggle('is-canceling', canceling);
  root.classList.toggle('is-done', status === 'done');
  root.setAttribute('aria-hidden', 'false');
  if (els.transferProgressLabel) els.transferProgressLabel.textContent = label;
  if (els.transferProgressPct) {
    els.transferProgressPct.textContent = indeterminate && percent <= 0
      ? '…'
      : `${percent}%`;
  }
  if (els.transferProgressBar && !indeterminate) {
    els.transferProgressBar.style.width = `${percent}%`;
  }
  if (els.transferProgressTrack) {
    els.transferProgressTrack.setAttribute('aria-valuenow', String(percent));
  }
  if (els.transferProgressEta) els.transferProgressEta.textContent = etaText;
  if (els.btnTransferCancel) {
    els.btnTransferCancel.hidden = false;
    els.btnTransferCancel.disabled = !canCancel;
    els.btnTransferCancel.textContent = canceling ? 'Cancelando…' : 'Cancelar';
  }
}

function hideTransferProgress() {
  setTransferProgress({ active: false });
}

async function cancelTransfer() {
  if (!window.api.transferCancel || transferCanceling || !transferBusy) return;
  transferCanceling = true;
  setTransferProgress({
    active: true,
    status: 'canceling',
    indeterminate: true,
    percent: 0,
    canCancel: false,
    label: 'Cancelando…',
  });
  setTransferHint('Cancelando transferência…', 'warn');
  try {
    await window.api.transferCancel();
  } catch (err) {
    transferCanceling = false;
    setTransferHint(err?.message || 'Não foi possível cancelar.', 'error');
    if (els.btnTransferCancel) {
      els.btnTransferCancel.disabled = false;
      els.btnTransferCancel.textContent = 'Cancelar';
    }
  }
}

function normalizeRemotePath(p) {
  const raw = String(p || '').trim() || '/';
  if (raw === '/') return '/';
  return raw.replace(/\/+$/, '') || '/';
}

function getActiveTransferRoot() {
  return transferRoots.find((r) => r.id === transferRootId) || transferRoots[0];
}

function rootBasePaths(root) {
  if (!root) return [DOWNLOAD_ROOT];
  const bases = [root.path, ...(root.aliases || [])].filter(Boolean);
  return [...new Set(bases.map(normalizeRemotePath))];
}

function findRootForPath(pathValue) {
  const path = normalizeRemotePath(pathValue);
  for (const root of transferRoots) {
    for (const base of rootBasePaths(root)) {
      if (path === base || path.startsWith(`${base}/`)) return root;
    }
  }
  // volume SD genérico ainda não registado
  if (/^\/storage\/(?!emulated\b|self\b)[^/]+/i.test(path)) {
    const m = path.match(/^(\/storage\/[^/]+)/i);
    if (m) {
      return {
        id: `sd:${m[1].slice('/storage/'.length)}`,
        label: 'Cartão SD',
        path: m[1],
        aliases: [],
      };
    }
  }
  return null;
}

function clampToFilesRoot(pathValue) {
  const path = normalizeRemotePath(pathValue || DOWNLOAD_ROOT);
  const matched = findRootForPath(path);
  if (matched) {
    // sincroniza raiz ativa se o caminho pertence a outro volume
    if (matched.id && transferRoots.some((r) => r.id === matched.id)) {
      transferRootId = matched.id;
    }
    return path;
  }
  const active = getActiveTransferRoot();
  return normalizeRemotePath(active?.path || DOWNLOAD_ROOT);
}

function isFilesRoot(pathValue) {
  const path = normalizeRemotePath(pathValue);
  const root = findRootForPath(path) || getActiveTransferRoot();
  return rootBasePaths(root).includes(path);
}

function filesBreadcrumb(pathValue) {
  const path = clampToFilesRoot(pathValue);
  const root = findRootForPath(path) || getActiveTransferRoot();
  const label = root?.label || 'Arquivos';
  for (const base of rootBasePaths(root)) {
    if (path === base) return label;
    if (path.startsWith(`${base}/`)) {
      return `${label} / ${path.slice(base.length + 1).split('/').join(' / ')}`;
    }
  }
  return label;
}

function syncTransferRootButtons() {
  if (!els.transferRoots) return;
  if (filesSource === 'pc') {
    els.transferRoots.querySelectorAll('[data-root]').forEach((btn) => {
      const key = btn.getAttribute('data-root');
      const active = key === pcRootId;
      btn.disabled = !!transferBusy;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    return;
  }
  const hasSd = transferRoots.some((r) => String(r.id).startsWith('sd'));
  els.transferRoots.querySelectorAll('[data-root]').forEach((btn) => {
    const key = btn.getAttribute('data-root');
    let active = false;
    let disabled = !!transferBusy || !filesPhoneReady;
    let title = filesPhoneReady ? '' : 'Conecte o celular primeiro';
    if (key === INTERNAL_ROOT.id) {
      active = transferRootId === INTERNAL_ROOT.id;
      if (filesPhoneReady) title = 'Armazenamento interno do celular';
    } else if (key === 'sd') {
      if (!hasSd) disabled = true;
      active = String(transferRootId).startsWith('sd');
      if (filesPhoneReady) title = hasSd ? 'Cartão SD removível' : 'Sem cartão SD detectado';
    }
    btn.disabled = disabled;
    btn.classList.toggle('is-active', active && !disabled);
    btn.setAttribute('aria-pressed', active && !disabled ? 'true' : 'false');
    btn.title = title;
  });
}

/** Cada nível do caminho: a raiz tem nome amigável, o último é a pasta aberta. */
function crumbSegments(pathValue) {
  const pc = filesSource === 'pc';
  const label = pc ? pcBreadcrumb(pathValue) : filesBreadcrumb(pathValue);
  const names = label.split(' / ');
  const sep = pc ? '\\' : '/';
  const parts = pathValue.split(/[\\/]/);
  return names.map((name, i) => {
    const up = names.length - 1 - i;
    return { name, path: up ? parts.slice(0, -up).join(sep) : pathValue };
  });
}

function renderTransferCrumb(pathValue) {
  if (!els.transferCrumb) return;
  const segments = crumbSegments(pathValue);
  const build = (expanded) => {
    const hideMiddle = !expanded && segments.length > 4;
    const nodes = [];
    segments.forEach((segment, i) => {
      if (hideMiddle && i > 0 && i < segments.length - 2) {
        if (i === 1) {
          const more = document.createElement('button');
          more.type = 'button';
          more.textContent = '…';
          more.setAttribute('aria-label', 'Mostrar caminho completo');
          more.title = segments.map((s) => s.name).join(' / ');
          more.addEventListener('click', () => {
            build(true);
            els.transferCrumb.querySelectorAll('button')[1]?.focus();
          });
          nodes.push(more);
        }
        return;
      }
      const current = i === segments.length - 1;
      const node = document.createElement(current ? 'span' : 'button');
      node.textContent = segment.name;
      node.title = current ? segment.name : `Voltar para ${segment.name}`;
      if (current) node.setAttribute('aria-current', 'page');
      else {
        node.type = 'button';
        node.disabled = transferBusy;
        node.addEventListener('click', () => {
          transferPendingNames = [segments[i + 1].name];
          navigateTransfer(segment.path);
        });
      }
      nodes.push(node);
    });
    els.transferCrumb.replaceChildren(...nodes.flatMap((node, i) => {
      if (!i) return [node];
      const sep = document.createElement('span');
      sep.className = 'crumb-sep';
      sep.textContent = '›';
      sep.setAttribute('aria-hidden', 'true');
      return [sep, node];
    }));
  };
  build(false);
}

/* —— Voltar (Alt+← ou botão lateral do mouse) e subir (Alt+↑ ou Backspace) —— */

/** Há celular com ADB pronto? Sem ele, locais e envios do celular ficam bloqueados. */
let filesPhoneReady = false;
let filesPlace = null;
const filesHistory = [];
let filesGoingBack = false;

function setFilesPhoneReady(ready) {
  if (filesPhoneReady === ready) return;
  filesPhoneReady = ready;
  syncTransferRootButtons();
  updateTransferActions({ skipHint: true });
}

/** Guarda a pasta que ficou para trás; recarregar a mesma pasta não conta. */
function recordFilesPlace(path) {
  const moved = filesPlace && (filesPlace.source !== filesSource || filesPlace.path !== path);
  if (moved && !filesGoingBack) {
    filesHistory.push(filesPlace);
    if (filesHistory.length > 50) filesHistory.shift();
  }
  filesGoingBack = false;
  filesPlace = { source: filesSource, path };
}

function goBackInFiles() {
  if (transferBusy || !filesHistory.length) return;
  const { source, path } = filesHistory.pop();
  filesGoingBack = true;
  // Ao sair de uma subpasta, ela fica destacada na lista de cima.
  const from = filesPlace?.source === source && filesPlace.path.startsWith(path) ? filesPlace.path.slice(path.length) : '';
  const child = /^[\\/]/.test(from) ? from.split(/[\\/]/)[1] : '';
  if (child) transferPendingNames = [child];
  if (source === 'phone') transferRootId = findRootForPath(path)?.id || transferRootId;
  if (source === filesSource) navigateTransfer(path);
  else switchFilesSource(source, path);
}

function goUpInFiles() {
  if (transferBusy) return;
  if (filesSource === 'pc') {
    const cur = normalizeLocalPath(els.transferPath.value || pcCurrentPath);
    if (isPcRootPath(cur)) return;
    const parts = cur.split(/[\\/]/);
    parts.pop();
    let parent = parts.join('\\');
    if (/^[A-Za-z]:$/.test(parent)) parent = `${parent}\\`;
    if (!parent || !pcRoots.some((r) => {
      const base = normalizeLocalPath(r.path).toLowerCase();
      const p = normalizeLocalPath(parent).toLowerCase();
      return p === base || p.startsWith(`${base}\\`) || p.startsWith(`${base}/`);
    })) {
      parent = getActivePcRoot()?.path || cur;
    }
    transferPendingNames = [cur.split(/[\\/]/).pop()];
    navigateTransfer(parent);
    return;
  }
  const cur = clampToFilesRoot(els.transferPath.value || DOWNLOAD_ROOT);
  if (isFilesRoot(cur)) return;
  const root = findRootForPath(cur) || getActiveTransferRoot();
  const idx = cur.lastIndexOf('/');
  let parent = idx > 0 ? cur.slice(0, idx) : (root?.path || DOWNLOAD_ROOT);
  const bases = rootBasePaths(root);
  const stillInside = bases.some((base) => parent === base || parent.startsWith(`${base}/`));
  if (!stillInside) parent = root?.path || DOWNLOAD_ROOT;
  transferPendingNames = [cur.slice(idx + 1)];
  navigateTransfer(clampToFilesRoot(parent));
}

function syncTransferNav() {
  if (filesSource === 'pc') {
    const path = normalizeLocalPath(els.transferPath?.value || pcCurrentPath || getActivePcRoot()?.path || '');
    if (els.transferPath) els.transferPath.value = path;
    pcCurrentPath = path;
    renderTransferCrumb(path);
    syncTransferRootButtons();
    return;
  }
  const path = clampToFilesRoot(els.transferPath?.value || DOWNLOAD_ROOT);
  if (els.transferPath) els.transferPath.value = path;
  renderTransferCrumb(path);
  syncTransferRootButtons();
}

function setButtonLabel(btn, text, count = 0) {
  btn.querySelector('.btn-label').textContent = text;
  if (count > 1) btn.dataset.count = count;
  else delete btn.dataset.count;
}

/** Segunda linha da dica: o que o botão faz ou por que está bloqueado. */
function setButtonHint(btn, text) {
  btn.querySelector('.btn-why').textContent = text;
  btn.setAttribute('aria-description', text);
}

/** Tipos que o Windows só exibe. Instaladores, scripts e desconhecidos precisam ser baixados. */
function canOpenPicked() {
  if (!transferSelected) return false;
  return filesSource === 'pc' || transferSelected.isDir || transferSelected.category !== 'other';
}

function updateTransferActions(options = {}) {
  const pcMode = filesSource === 'pc';
  const count = transferPicked.size;
  const noPhone = !filesPhoneReady;
  const needPhone = 'Conecte o celular primeiro';

  els.btnTransferOpen.disabled = transferBusy || !canOpenPicked();
  setButtonLabel(els.btnTransferOpen, transferSelected ? (transferSelected.isDir ? 'Abrir pasta' : 'Abrir arquivo') : 'Abrir');
  if (count !== 1) setButtonHint(els.btnTransferOpen, 'Selecione um item para abrir');
  else setButtonHint(els.btnTransferOpen, canOpenPicked() ? 'Abre o item selecionado (Ctrl+O)' : 'Este tipo não abre direto. Use Baixar.');

  els.btnTransferPull.disabled = transferBusy || noPhone || !count;
  setButtonLabel(els.btnTransferPull, count > 1 ? `Baixar ${count} itens` : 'Baixar', count);
  setButtonHint(els.btnTransferPull, count ? 'Salva a seleção no PC (Ctrl+S)' : 'Selecione itens na lista para baixar');

  els.btnTransferSendPc.disabled = transferBusy || noPhone || !count;
  setButtonLabel(els.btnTransferSendPc, count > 1 ? `Enviar ${count} ao celular` : 'Enviar ao celular', count);
  if (noPhone) setButtonHint(els.btnTransferSendPc, needPhone);
  else setButtonHint(els.btnTransferSendPc, count ? 'Envia para a pasta Download do celular' : 'Selecione itens para enviar');

  els.btnTransferPushFiles.disabled = transferBusy || noPhone || pcMode;
  setButtonHint(els.btnTransferPushFiles, noPhone ? needPhone : 'Envia arquivos do PC para a pasta aberta no celular (Ctrl+U)');
  els.btnTransferPushFolder.disabled = transferBusy || noPhone || pcMode;
  setButtonHint(els.btnTransferPushFolder, noPhone ? needPhone : 'Envia uma pasta (com subpastas) para a pasta aberta');
  if (options.skipHint || transferBusy) return;
  setTransferHint(defaultTransferHint());
}

function setTransferBusy(busy, label, tone = '') {
  transferBusy = busy;
  if (!busy) transferCanceling = false;
  const controls = [
    els.btnTransferRefresh,
    els.transferPath,
  ];
  controls.forEach((el) => {
    if (el) el.disabled = !!busy;
  });
  syncTypeFilter();
  if (els.transferPanel) {
    els.transferPanel.classList.toggle('is-busy', !!busy);
  }
  syncTransferNav();
  updateTransferActions({ skipHint: true });
  if (label) setTransferHint(label, tone);
  if (!busy) {
    hideTransferProgress();
    pumpThumbs();
  }
}

async function refreshTransferRoots() {
  if (!window.api.transferRoots) return;
  try {
    const result = await window.api.transferRoots();
    if (!result?.success || !Array.isArray(result.roots)) return;
    const sd = result.roots.filter((r) => String(r.id).startsWith('sd'));
    transferRoots = [INTERNAL_ROOT, ...sd];
    if (!transferRoots.some((r) => r.id === transferRootId)) {
      transferRootId = INTERNAL_ROOT.id;
    }
    syncTransferRootButtons();
  } catch {
    // mantém roots em cache
  }
}

async function switchTransferRoot(rootKey) {
  if (transferBusy) return;
  let next = null;
  if (rootKey === INTERNAL_ROOT.id) {
    next = INTERNAL_ROOT;
  } else if (rootKey === 'sd') {
    next = transferRoots.find((r) => String(r.id).startsWith('sd'));
  }
  if (!next) {
    setTransferHint('Cartão SD não detectado neste celular.');
    syncTransferRootButtons();
    return;
  }
  transferRootId = next.id;
  els.transferPath.value = normalizeRemotePath(next.path);
  syncTransferNav();
  await refreshTransferList({ force: true });
}

function formatSize(n) {
  if (n == null || Number.isNaN(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function joinRemote(dir, name) {
  const base = String(dir || '').replace(/\/+$/, '') || '/';
  return base === '/' ? `/${name}` : `${base}/${name}`;
}

function fileExtension(name) {
  const base = String(name || '').split(/[\\/]/).pop() || '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

function transferIconFor(entry) {
  const cat = categorizeEntry(entry);
  return TRANSFER_CAT_ICONS[cat] || TRANSFER_CAT_ICONS.other;
}

function categorizeEntry(entry) {
  if (entry.isDir) return 'folders';
  const ext = fileExtension(entry.name);
  if (!ext) return 'other';
  if (TRANSFER_EXT.images.has(ext)) return 'images';
  if (TRANSFER_EXT.videos.has(ext)) return 'videos';
  if (TRANSFER_EXT.audio.has(ext)) return 'audio';
  if (TRANSFER_EXT.docs.has(ext)) return 'docs';
  return 'other';
}

function countByCategory(entries) {
  const counts = Object.fromEntries(TRANSFER_CAT_ORDER.map((cat) => [cat, 0]));
  entries.forEach((entry) => {
    const cat = entry.category || categorizeEntry(entry);
    if (counts[cat] != null) counts[cat] += 1;
  });
  return counts;
}

/** Um filtro só, discreto: a lista mostra tudo misturado até alguém escolher um tipo. */
function syncTypeFilter() {
  const tallies = countByCategory(transferEntries);
  const options = [['all', 'Todos os tipos'], ...TRANSFER_CAT_ORDER.map((cat) => [cat, TRANSFER_CAT_LABELS[cat]])];
  if (!els.transferType.options.length) {
    els.transferType.append(...options.map(([value, label]) => new Option(label, value)));
  }
  options.forEach(([cat, label], i) => {
    if (cat === 'all') return;
    const option = els.transferType.options[i];
    option.text = tallies[cat] ? `${label} (${tallies[cat]})` : label;
    option.disabled = !tallies[cat];
  });
  els.transferType.value = transferCategory;
  els.transferType.disabled = transferBusy || !transferEntries.length;
  els.transferType.classList.toggle('is-on', transferCategory !== 'all');
}

function stopPreviewMedia() {
  if (els.transferPreviewAudio) {
    try { els.transferPreviewAudio.pause(); } catch (_) { /* ignore */ }
    els.transferPreviewAudio.removeAttribute('src');
    try { els.transferPreviewAudio.load(); } catch (_) { /* ignore */ }
  }
  if (els.transferPreviewVideo) {
    try { els.transferPreviewVideo.pause(); } catch (_) { /* ignore */ }
    els.transferPreviewVideo.removeAttribute('src');
    try { els.transferPreviewVideo.load(); } catch (_) { /* ignore */ }
  }
  if (els.transferPreviewPdf) {
    els.transferPreviewPdf.removeAttribute('src');
  }
  if (els.transferPreviewText) {
    els.transferPreviewText.textContent = '';
  }
  if (els.transferPreviewMedia) {
    els.transferPreviewMedia.classList.remove('is-open');
    els.transferPreviewMedia.removeAttribute('data-kind');
    els.transferPreviewMedia.hidden = true;
  }
}

function openPreviewMedia(kind) {
  if (!els.transferPreviewMedia) return;
  els.transferPreviewMedia.hidden = false;
  els.transferPreviewMedia.dataset.kind = kind;
  els.transferPreviewMedia.classList.add('is-open');
}

function isPreviewableEntry(entry) {
  if (!entry || entry.isDir) return false;
  return PREVIEWABLE_EXT.has(fileExtension(entry.name));
}

/* —— Lista: seleção, ordem e busca —— */

let previewDelayTimer = null;
/** Itens selecionados: caminho → { name, isDir, path, category, size }. transferSelected é o único, quando há só um. */
let transferPicked = new Map();
let transferFocusPath = '';
let transferAnchorPath = '';
let transferQuery = '';
/** Nomes a destacar na próxima leitura (pasta de onde se voltou, arquivos recém-enviados). */
let transferPendingNames = null;

const nameCollator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const SORT_COLUMNS = {
  name: { label: 'nome', firstDir: 1 },
  modified: { label: 'data de modificação', firstDir: -1 },
  type: { label: 'tipo', firstDir: 1 },
  size: { label: 'tamanho', firstDir: -1 },
};
let transferSort = { key: 'name', dir: 1 };
try {
  const saved = JSON.parse(localStorage.getItem('clevenrec.files.sort'));
  if (SORT_COLUMNS[saved?.key] && Math.abs(saved.dir) === 1) transferSort = saved;
} catch (_) { /* fica a ordem padrão */ }

function sortTransferEntries(entries) {
  const { key, dir } = transferSort;
  const value = {
    modified: (e) => e.modified || 0,
    size: (e) => e.size || 0,
  }[key];
  return [...entries].sort((a, b) => {
    // Pastas sempre primeiro, como no Explorador.
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    let order = 0;
    if (value) order = value(a) - value(b);
    else if (key === 'type') order = nameCollator.compare(kindLabel(a), kindLabel(b));
    else order = nameCollator.compare(a.name, b.name);
    return (order * dir) || nameCollator.compare(a.name, b.name);
  });
}

function syncSortHeaders() {
  document.querySelectorAll('#filesHead [data-sort]').forEach((btn) => {
    const { label } = SORT_COLUMNS[btn.dataset.sort];
    const active = btn.dataset.sort === transferSort.key;
    btn.dataset.dir = active ? (transferSort.dir === 1 ? 'asc' : 'desc') : '';
    const state = active ? `, ordem ${transferSort.dir === 1 ? 'crescente' : 'decrescente'}` : '';
    btn.setAttribute('aria-label', `Ordenar por ${label}${state}`);
    btn.title = `Ordenar por ${label}`;
  });
}

function foldText(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Criados uma vez: um formatador por linha travava pastas com milhares de itens. */
const DATE_FORMATS = {
  time: new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  day: new Intl.DateTimeFormat('pt-BR'),
  short: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
};

function formatModified(ms) {
  if (!ms) return '';
  const date = new Date(ms);
  return date.toDateString() === new Date().toDateString()
    ? `Hoje, ${DATE_FORMATS.time.format(date)}`
    : DATE_FORMATS.day.format(date);
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** “2 arquivos · 12 MB” / “1 pasta”: o tamanho das pastas não é conhecido, por isso não entra na soma. */
function describePicked() {
  const items = [...transferPicked.values()];
  const files = items.filter((i) => !i.isDir);
  const folders = items.length - files.length;
  return [
    files.length ? plural(files.length, 'arquivo', 'arquivos') : '',
    folders ? plural(folders, 'pasta', 'pastas') : '',
    formatSize(files.reduce((sum, i) => sum + (i.size || 0), 0) || null),
  ].filter(Boolean).join(' · ');
}

/** Linhas à vista, na ordem e por caminho: procurar no DOM a cada clique pesa em pastas grandes. */
let listRows = [];
let rowByPath = new Map();
/** Linhas marcadas (selecionadas ou com o foco) na última atualização. */
let markedRows = new Set();

/** Único lugar que troca o conteúdo da lista: o índice acompanha sempre. */
function setListContent(rows, message = null) {
  listRows = rows;
  rowByPath = new Map(rows.map((li) => [li.dataset.path, li]));
  markedRows = new Set();
  const fragment = document.createDocumentFragment();
  fragment.append(...(message ? [message] : []));
  rows.forEach((li) => fragment.append(li));
  els.transferList.replaceChildren(fragment);
}

function transferRows() {
  return listRows;
}

function pickedFromEntry(entry, path) {
  return {
    name: entry.name,
    isDir: !!entry.isDir,
    path,
    category: categorizeEntry(entry),
    size: entry.size,
  };
}

/** Reflete transferPicked/transferFocusPath na lista, no cabeçalho, nas ações e nos detalhes. */
function syncTransferSelection({ previewDelay = 0, keepPreview = false, skipHint = false } = {}) {
  const rows = transferRows();
  transferSelected = transferPicked.size === 1 ? [...transferPicked.values()][0] : null;
  els.transferList.removeAttribute('aria-activedescendant');
  const focusRow = rowByPath.get(transferFocusPath);
  const marked = new Set([...transferPicked.keys()].map((path) => rowByPath.get(path)).filter(Boolean));
  if (focusRow) marked.add(focusRow);
  // Só toca nas linhas que mudaram: numa pasta grande, o resto é trabalho perdido.
  new Set([...markedRows, ...marked]).forEach((li) => {
    const selected = transferPicked.has(li.dataset.path);
    if (li.classList.contains('is-selected') !== selected) {
      li.classList.toggle('is-selected', selected);
      li.setAttribute('aria-selected', selected ? 'true' : 'false');
    }
    li.classList.toggle('is-focused', li === focusRow);
  });
  markedRows = marked;
  if (focusRow) els.transferList.setAttribute('aria-activedescendant', focusRow.id);
  els.transferList.classList.toggle('has-selection', transferPicked.size > 0);
  els.transferSelectAll.disabled = !rows.length;
  els.transferSelectAll.checked = rows.length > 0 && transferPicked.size === rows.length;
  els.transferSelectAll.indeterminate = transferPicked.size > 0 && transferPicked.size < rows.length;
  updateTransferActions({ skipHint });

  if (!keepPreview) syncDetailsPanel(previewDelay);
}

/** mode: 'single' substitui, 'toggle' soma/retira, 'range' estende desde a âncora, 'focus' só move o foco. */
function pickTransferRow(li, mode = 'single', options = {}) {
  if (!li || transferBusy) return;
  const { path } = li.dataset;
  const add = (row) => transferPicked.set(row.dataset.path, pickedFromEntry(row.transferEntry, row.dataset.path));
  if (mode === 'range') {
    const rows = transferRows();
    const anchor = Math.max(rows.findIndex((r) => r.dataset.path === transferAnchorPath), 0);
    const target = rows.indexOf(li);
    transferPicked.clear();
    rows.slice(Math.min(anchor, target), Math.max(anchor, target) + 1).forEach(add);
    transferAnchorPath = rows[anchor].dataset.path;
  } else if (mode === 'toggle') {
    if (!transferPicked.delete(path)) add(li);
    transferAnchorPath = path;
  } else if (mode === 'single') {
    transferPicked.clear();
    add(li);
    transferAnchorPath = path;
  }
  transferFocusPath = path;
  syncTransferSelection({ ...options, keepPreview: mode === 'focus' });
  li.scrollIntoView({ block: 'nearest' });
}

function pickAllTransferRows() {
  if (transferBusy) return;
  transferPicked = new Map(transferRows().map((li) => [li.dataset.path, pickedFromEntry(li.transferEntry, li.dataset.path)]));
  syncTransferSelection();
}

function clearTransferPick(options) {
  transferPicked.clear();
  transferAnchorPath = '';
  syncTransferSelection(options);
}

/* —— Painel de detalhes —— */

const TRANSFER_KIND_NAMES = {
  folders: 'Pasta',
  images: 'Imagem',
  videos: 'Vídeo',
  audio: 'Áudio',
  docs: 'Documento',
  other: 'Arquivo',
};
/** Tipo de cada item, não do grupo: “Imagem PNG”, “Documento PDF”, “Pasta”. */
function kindLabel(entry) {
  const ext = entry.isDir ? '' : fileExtension(entry.name).toUpperCase();
  return [TRANSFER_KIND_NAMES[categorizeEntry(entry)], ext].filter(Boolean).join(' ');
}

const MB = 1024 * 1024;
/** No celular a prévia copia o arquivo inteiro: acima disto, só a pedido. */
const PREVIEW_AUTO_BYTES = 10 * MB;
/** Limites do processo principal, para nem oferecer uma prévia que seria recusada. */
const PREVIEW_MAX_BYTES = { images: 15 * MB, audio: 40 * MB, videos: 80 * MB, docs: 40 * MB };
const FOLDER_PEEK = 6;

let detailsOpen = localStorage.getItem('clevenrec.files.details') !== '0';
/** Resumo das pastas já consultadas; esvaziado a cada leitura da lista. */
const folderPeekCache = new Map();

function setDetailsHeader(icon, name, info) {
  els.transferPreviewIcon.innerHTML = icon;
  els.transferPreviewName.textContent = name;
  els.transferPreviewName.title = name;
  els.transferPreviewInfo.textContent = info;
}

/** rows: [rótulo, valor, { copy }]. Valores vazios não aparecem. */
function setDetailsProps(rows) {
  els.detailsProps.replaceChildren(...rows.filter(([, value]) => value).map(([label, value, options = {}]) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    row.append(dt, dd);
    if (options.copy) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-link';
      btn.textContent = 'Copiar caminho';
      btn.addEventListener('click', copyPickedPaths);
      dd.append(btn);
    }
    return row;
  }));
}

function addDetailsProp(label, value) {
  const row = document.createElement('div');
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = label;
  dd.textContent = value;
  row.append(dt, dd);
  // Antes de “Local”, que é o valor mais comprido e fica por último.
  els.detailsProps.insertBefore(row, els.detailsProps.lastElementChild);
}

/** state: '' (sem palco), 'loading', 'message', 'image' ou 'media'. */
function setDetailsStage(state, { text = '', action = null } = {}) {
  els.transferPreviewFrame.hidden = !state;
  els.transferPreviewFrame.dataset.state = state;
  els.transferPreviewFrame.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  els.detailsStageText.textContent = text;
  els.detailsStageAction.hidden = !action;
  els.detailsStageAction.textContent = action?.label || '';
  els.detailsStageAction.onclick = action?.run || null;
}

function setDetailsList(title, rows, more = 0) {
  els.detailsList.hidden = !rows.length;
  els.detailsListTitle.textContent = title;
  els.detailsListItems.replaceChildren(...rows.map(({ icon, name, value, pick }) => {
    const li = document.createElement('li');
    let row = li;
    if (pick) {
      row = document.createElement('button');
      row.type = 'button';
      row.className = 'details-pick';
      row.addEventListener('click', pick);
      li.append(row);
    }
    row.innerHTML = `<span class="xfer-icon" aria-hidden="true">${icon}</span><span class="details-item-name"></span><span class="details-item-value"></span>`;
    row.children[1].textContent = name;
    row.children[1].title = name;
    row.children[2].textContent = value;
    return li;
  }));
  if (!more) return;
  const li = document.createElement('li');
  li.className = 'details-more';
  li.textContent = `e mais ${plural(more, 'item', 'itens')}`;
  els.detailsListItems.append(li);
}

function resetDetails() {
  transferPreviewToken += 1; // uma prévia ainda a carregar não volta a aparecer
  clearTimeout(previewDelayTimer);
  stopPreviewMedia();
  els.transferPreviewImg.removeAttribute('src');
  setDetailsStage('');
  setDetailsList('', []);
  return transferPreviewToken;
}

function sumFileSizes(items) {
  return items.reduce((sum, item) => sum + (item.isDir ? 0 : (item.size || 0)), 0);
}

function countLabel(items) {
  const folders = items.filter((i) => i.isDir).length;
  const files = items.length - folders;
  return [
    folders ? plural(folders, 'pasta', 'pastas') : '',
    files ? plural(files, 'arquivo', 'arquivos') : '',
  ].filter(Boolean).join(', ');
}

function placeLabel(path) {
  return filesSource === 'pc' ? pcBreadcrumb(path) : filesBreadcrumb(path);
}

/** Nada selecionado: em vez de um painel vazio, descreve a pasta aberta. */
function showFolderOverview() {
  resetDetails();
  if (!transferEntries.length) {
    setDetailsHeader(TRANSFER_CAT_ICONS.folders, 'Nada para mostrar', '');
    setDetailsProps([]);
    return;
  }
  const label = placeLabel(transferCurrentPath);
  setDetailsHeader(TRANSFER_CAT_ICONS.folders, label.split(' / ').pop(), 'Pasta aberta');
  setDetailsProps([
    ['Conteúdo', countLabel(transferEntries)],
    ['Tamanho', [formatSize(sumFileSizes(transferEntries)), transferEntries.some((e) => e.isDir) ? 'sem contar as pastas' : ''].filter(Boolean).join(' · ')],
    ['Local', label, { copy: true }],
  ]);
  const files = transferEntries.filter((e) => !e.isDir).sort((a, b) => (b.modified || 0) - (a.modified || 0));
  setDetailsList('Arquivos mais recentes', files.slice(0, FOLDER_PEEK).map((file) => ({
    icon: transferIconFor(file),
    name: file.name,
    value: formatModified(file.modified),
    pick: () => pickListedItem(file.name),
  })));
}

/** Seleciona na lista um arquivo citado nos detalhes, mesmo que um filtro o esconda. */
function pickListedItem(name) {
  if (transferBusy) return;
  if (!transferRows().some((li) => li.dataset.name === name)) resetTransferFilters();
  transferPendingNames = [name];
  renderTransferList(transferEntries, transferCurrentPath);
  els.transferList.focus();
}

function showMultiDetails() {
  resetDetails();
  const items = [...transferPicked.values()];
  const folders = items.some((i) => i.isDir);
  setDetailsHeader(TRANSFER_CAT_ICONS.other, `${items.length} itens selecionados`, countLabel(items));
  setDetailsProps([['Tamanho', [formatSize(sumFileSizes(items)), folders ? 'sem contar as pastas' : ''].filter(Boolean).join(' · ')]]);
  setDetailsList('Itens', items.slice(0, FOLDER_PEEK).map((item) => ({
    icon: transferIconFor(item),
    name: item.name,
    value: item.isDir ? '' : formatSize(item.size),
  })), Math.max(0, items.length - FOLDER_PEEK));
}

async function showFolderContents(path, token) {
  const cached = folderPeekCache.get(path);
  if (!cached) setDetailsStage('loading', { text: 'Lendo a pasta…' });
  let result = cached;
  try {
    result = result || await (filesSource === 'pc' ? window.api.pcList : window.api.transferList)({ path });
  } catch (err) {
    result = { success: false, message: err?.message };
  }
  if (token !== transferPreviewToken) return;
  if (!result?.success) {
    setDetailsStage('message', { text: 'Não foi possível ler o conteúdo desta pasta.' });
    return;
  }
  folderPeekCache.set(path, result);
  setDetailsStage('');
  const items = sortTransferEntries((result.entries || []).map((e) => ({ ...e, category: categorizeEntry(e) })));
  addDetailsProp('Conteúdo', countLabel(items) || 'Vazia');
  const size = sumFileSizes(items);
  if (size) addDetailsProp('Tamanho', `${formatSize(size)}${items.some((i) => i.isDir) ? ' · sem contar as subpastas' : ''}`);
  setDetailsList('Conteúdo', items.slice(0, FOLDER_PEEK).map((item) => ({
    icon: transferIconFor(item),
    name: item.name,
    value: item.isDir ? '' : formatSize(item.size),
  })), Math.max(0, items.length - FOLDER_PEEK));
}

async function loadFilePreview(entry, path, token) {
  const api = filesSource === 'pc' ? window.api.pcPreview : window.api.transferPreview;
  const canOpen = canOpenPicked();
  const openAction = canOpen ? { label: 'Abrir arquivo', run: openSelectedItem } : null;
  setDetailsStage('loading', { text: 'Carregando prévia…' });
  let result;
  try {
    result = await (filesSource === 'pc'
      ? api({ localPath: path, path, size: entry.size })
      : api({ remotePath: path, size: entry.size }));
  } catch (err) {
    result = { success: false, message: err?.message };
  }
  if (token !== transferPreviewToken) return;

  if (!result?.success) {
    if (result?.tooLarge) setDetailsStage('message', { text: 'Grande demais para a prévia.', action: openAction });
    else if (result?.unsupported) setDetailsStage('message', { text: 'Este formato não tem prévia.', action: openAction });
    else {
      setDetailsStage('message', {
        text: result?.message || 'Não foi possível carregar a prévia.',
        action: { label: 'Tentar de novo', run: () => loadFilePreview(entry, path, token) },
      });
    }
    return;
  }

  const unplayable = () => {
    if (token !== transferPreviewToken) return;
    stopPreviewMedia();
    setDetailsStage('message', { text: 'Este formato não toca aqui.', action: openAction });
  };
  const showDuration = (e) => {
    const total = Math.round(e.target.duration);
    if (token !== transferPreviewToken || !Number.isFinite(total)) return;
    const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
    addDetailsProp('Duração', [...(h ? [h, String(m).padStart(2, '0')] : [m]), String(s).padStart(2, '0')].join(':'));
    if (e.target.videoWidth) addDetailsProp('Dimensões', `${e.target.videoWidth} × ${e.target.videoHeight}`);
  };

  if (result.kind === 'image' && result.dataUrl) {
    els.transferPreviewImg.onload = () => {
      if (token !== transferPreviewToken) return;
      setDetailsStage('image');
      addDetailsProp('Dimensões', `${els.transferPreviewImg.naturalWidth} × ${els.transferPreviewImg.naturalHeight}`);
    };
    els.transferPreviewImg.onerror = unplayable;
    els.transferPreviewImg.alt = `Prévia de ${entry.name}`;
    els.transferPreviewImg.src = result.dataUrl;
  } else if ((result.kind === 'audio' || result.kind === 'video') && result.mediaUrl) {
    const player = result.kind === 'audio' ? els.transferPreviewAudio : els.transferPreviewVideo;
    setDetailsStage('media');
    openPreviewMedia(result.kind);
    player.onerror = unplayable;
    player.onloadedmetadata = showDuration;
    player.src = result.mediaUrl;
  } else if (result.kind === 'pdf' && result.mediaUrl) {
    setDetailsStage('media');
    openPreviewMedia('pdf');
    els.transferPreviewPdf.src = result.mediaUrl;
  } else if (result.kind === 'text' && typeof result.text === 'string') {
    setDetailsStage('media');
    openPreviewMedia('text');
    els.transferPreviewText.textContent = result.text || '(arquivo vazio)';
    if (result.truncated) addDetailsProp('Prévia', 'Só o início do texto');
  } else {
    setDetailsStage('message', { text: 'Este formato não tem prévia.', action: openAction });
  }
}

/** Os dados do item aparecem na hora; prévia e conteúdo chegam depois, e só se a seleção não mudar. */
function showItemDetails(entry, path, delay = 0) {
  const token = resetDetails();
  const cat = categorizeEntry(entry);
  const size = entry.isDir ? '' : formatSize(entry.size);
  setDetailsHeader(transferIconFor(entry), entry.name, [kindLabel(entry), size].filter(Boolean).join(' · '));
  setDetailsProps([
    ['Modificado', entry.modified ? new Date(entry.modified).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' }) : ''],
    ['Local', placeLabel(transferCurrentPath), { copy: true }],
  ]);

  let load = null;
  if (entry.isDir) load = () => showFolderContents(path, token);
  else if (!isPreviewableEntry(entry)) {
    setDetailsStage('message', {
      text: 'Este formato não tem prévia.',
      action: canOpenPicked() ? { label: 'Abrir arquivo', run: openSelectedItem } : null,
    });
  } else if (entry.size > PREVIEW_MAX_BYTES[cat]) {
    setDetailsStage('message', { text: 'Grande demais para a prévia.', action: { label: 'Abrir arquivo', run: openSelectedItem } });
  } else if (filesSource === 'phone' && entry.size > PREVIEW_AUTO_BYTES) {
    setDetailsStage('message', {
      text: `A prévia precisa copiar ${size} do celular.`,
      action: { label: 'Carregar prévia', run: () => loadFilePreview(entry, path, token) },
    });
  } else load = () => loadFilePreview(entry, path, token);
  if (!load) return;
  if (delay) previewDelayTimer = setTimeout(load, delay);
  else load();
}

function syncDetailsPanel(delay = 0) {
  if (!detailsOpen) {
    resetDetails();
    return;
  }
  const entry = transferSelected && rowByPath.get(transferSelected.path)?.transferEntry;
  if (entry) showItemDetails(entry, transferSelected.path, delay);
  else if (transferPicked.size) showMultiDetails();
  else showFolderOverview();
}

/** Fechado, o painel não copia nada do celular. */
function setDetailsOpen(open) {
  detailsOpen = open;
  localStorage.setItem('clevenrec.files.details', open ? '1' : '0');
  els.transferPreview.hidden = !open;
  els.btnDetails.classList.toggle('is-on', open);
  els.btnDetails.setAttribute('aria-expanded', open ? 'true' : 'false');
  els.btnDetails.title = `${open ? 'Ocultar' : 'Mostrar'} detalhes (Alt+P)`;
  syncDetailsPanel();
}

function navigateTransfer(path) {
  if (transferBusy) return;
  els.transferPath.value = path;
  if (filesSource === 'pc') pcCurrentPath = path;
  refreshTransferList();
  els.transferList.focus();
}

function openTransferFolder(entry, currentPath) {
  if (entry?.isDir) navigateTransfer(entryFullPath(entry, currentPath));
}

/** Abrir = entrar na pasta ou ver o arquivo no programa padrão do Windows. */
function openTransferRow(li) {
  if (!li || transferBusy) return;
  if (li.transferEntry.isDir) {
    openTransferFolder(li.transferEntry, transferCurrentPath);
    return;
  }
  pickTransferRow(li);
  openSelectedItem();
}

/* —— Lista ou grade —— */

const FILES_VIEW_KEY = 'clevenrec.files.view';
const THUMB_EDGE = 240;
const THUMB_CACHE_MAX = 500;
let filesView = localStorage.getItem(FILES_VIEW_KEY) === 'grid' ? 'grid' : 'list';
/** Versão do arquivo → URL da miniatura; '' marca imagem inválida. Falha de leitura não fica guardada. */
const thumbCache = new Map();
const thumbQueue = new Set();
let thumbsLoading = 0;

/** Só o que está à vista entra na fila; o que saiu da tela antes da vez não é copiado. */
const thumbObserver = new IntersectionObserver((changes) => {
  changes.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) thumbQueue.add(target);
    else thumbQueue.delete(target);
  });
  pumpThumbs();
}, { root: els.transferList, rootMargin: '120px' });

function thumbKey(li) {
  return [filesSource, li.dataset.path, li.transferEntry.size, li.transferEntry.modified].join('|');
}

function showThumb(li, url) {
  if (!url) return;
  const img = new Image();
  img.alt = '';
  img.draggable = false;
  img.src = url;
  li.querySelector('.xfer-icon').replaceChildren(img);
}

function prepareThumb(li) {
  const entry = li.transferEntry;
  if (li.dataset.cat !== 'images' || entry.size > PREVIEW_AUTO_BYTES) return;
  const key = thumbKey(li);
  if (thumbCache.has(key)) showThumb(li, thumbCache.get(key));
  else thumbObserver.observe(li);
}

async function makeThumb(li) {
  const result = await window.api.fileThumb({ source: filesSource, path: li.dataset.path, size: li.transferEntry.size });
  if (!result?.success) return null;
  const bitmap = await createImageBitmap(new Blob([result.bytes], { type: result.mime }));
  const scale = Math.min(1, THUMB_EDGE / Math.min(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return URL.createObjectURL(await canvas.convertToBlob({ type: 'image/webp', quality: 0.8 }));
}

/** Duas cópias por vez, e nenhuma durante transferência ou gravação: ambas usam o mesmo cabo. */
function pumpThumbs() {
  while (thumbsLoading < 2 && thumbQueue.size && !transferBusy && !isActive) {
    const [li] = thumbQueue;
    const key = thumbKey(li);
    thumbQueue.delete(li);
    thumbObserver.unobserve(li);
    thumbsLoading += 1;
    makeThumb(li).catch(() => '').then((url) => {
      if (url !== null) thumbCache.set(key, url);
      if (thumbCache.size > THUMB_CACHE_MAX) {
        const [oldest, oldUrl] = thumbCache.entries().next().value;
        thumbCache.delete(oldest);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
      }
      // Uma sincronização pode ter redesenhado a lista enquanto a imagem vinha.
      const current = li.isConnected ? li : transferRows().find((row) => thumbKey(row) === key);
      if (current && filesView === 'grid') showThumb(current, url);
      thumbsLoading -= 1;
      pumpThumbs();
    });
  }
}

function syncFilesView() {
  els.transferList.dataset.view = filesView;
  els.filesView.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.mode === filesView ? 'true' : 'false');
  });
}

function setFilesView(mode) {
  if (mode === filesView) return;
  filesView = mode;
  localStorage.setItem(FILES_VIEW_KEY, mode);
  syncFilesView();
  if (!transferEntries.length) return;
  renderTransferList(transferEntries, transferCurrentPath, { quiet: true });
  rowByPath.get(transferFocusPath)?.scrollIntoView({ block: 'nearest' });
}

els.filesView.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-mode]');
  if (btn) setFilesView(btn.dataset.mode);
});
syncFilesView();

const rowTemplate = document.createElement('li');
rowTemplate.setAttribute('role', 'option');
rowTemplate.setAttribute('aria-selected', 'false');
rowTemplate.innerHTML = '<span class="xfer-check" aria-hidden="true"></span><span class="xfer-icon" aria-hidden="true"></span><span class="xfer-name"></span><span class="xfer-date"></span><span class="xfer-type"></span><span class="xfer-size"></span>';
/** Ícone de cada tipo, lido do texto SVG uma única vez. */
const iconNodes = new Map();

function cloneIcon(cat, entry) {
  if (!iconNodes.has(cat)) {
    const holder = document.createElement('template');
    holder.innerHTML = transferIconFor(entry);
    iconNodes.set(cat, holder.content);
  }
  return iconNodes.get(cat).cloneNode(true);
}

function makeTransferRow(entry, currentPath, index) {
  const li = rowTemplate.cloneNode(true);
  const [, icon, name, date, type, size] = li.children;
  const cat = categorizeEntry(entry);
  li.className = entry.isDir ? 'is-dir' : `is-file is-${cat}`;
  li.id = `xfer-item-${index}`;
  li.transferEntry = entry;
  li.dataset.name = entry.name;
  li.dataset.path = entryFullPath(entry, currentPath);
  li.dataset.dir = entry.isDir ? '1' : '0';
  li.dataset.cat = cat;
  icon.append(cloneIcon(cat, entry));
  name.textContent = entry.name;
  date.textContent = formatModified(entry.modified);
  type.textContent = kindLabel(entry);
  size.textContent = entry.isDir ? '' : formatSize(entry.size);
  if (filesView === 'grid') prepareThumb(li);
  return li;
}

/** A dica só é montada quando o mouse chega ao item. */
els.transferList.addEventListener('pointerover', (e) => {
  const li = e.target.closest('li[data-path]');
  if (!li || li.title) return;
  const entry = li.transferEntry;
  const modified = entry.modified ? DATE_FORMATS.short.format(entry.modified) : '';
  li.title = [entry.name, [kindLabel(entry), entry.isDir ? '' : formatSize(entry.size)].filter(Boolean).join(' · '), modified && `Modificado em ${modified}`].filter(Boolean).join('\n');
});

/** Estado vazio ou de erro: diz o que houve e oferece o próximo passo. */
function showListMessage(title, text = '', actions = []) {
  const li = document.createElement('li');
  li.className = 'transfer-empty';
  li.setAttribute('role', 'presentation');
  const strong = document.createElement('strong');
  strong.textContent = title;
  const p = document.createElement('p');
  p.textContent = text;
  li.append(strong, p, ...actions.map(({ label, run }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-ghost';
    btn.textContent = label;
    btn.addEventListener('click', run);
    return btn;
  }));
  setListContent([], li);
}

function showListFailure(title, message) {
  recordFilesPlace(els.transferPath.value);
  transferPendingNames = null;
  transferEntries = [];
  syncTypeFilter();
  showListMessage(title, message, [{ label: 'Tentar de novo', run: () => refreshTransferList() }]);
  clearTransferPick({ skipHint: true });
  syncTransferNav();
  setTransferHint('');
}

function resetTransferFilters() {
  transferCategory = 'all';
  transferQuery = '';
  els.transferSearch.value = '';
}

function renderTransferList(entries = [], currentPath, { quiet = false } = {}) {
  if (!els.transferList) return;
  const nextPath = currentPath || transferCurrentPath;
  const samePlace = nextPath === transferCurrentPath;
  const versionOf = () => {
    const e = transferSelected && rowByPath.get(transferSelected.path)?.transferEntry;
    return e ? [transferSelected.path, e.size, e.modified].join('|') : '';
  };
  const before = quiet ? versionOf() : '';
  const skipHint = quiet && els.transferHint.textContent !== defaultTransferHint();
  const scrollTop = samePlace ? els.transferList.scrollTop : 0;
  if (!samePlace) {
    resetTransferFilters();
    transferPicked.clear();
    transferFocusPath = '';
    transferAnchorPath = '';
  }
  transferEntries = Array.isArray(entries) ? entries : [];
  folderPeekCache.clear();
  transferCurrentPath = nextPath;
  if (filesSource === 'phone') lastPhonePath = nextPath;
  recordFilesPlace(nextPath);
  syncTransferNav();

  const enriched = transferEntries.map((entry) => ({ ...entry, category: categorizeEntry(entry) }));
  syncTypeFilter();

  const query = foldText(transferQuery.trim());
  const visible = sortTransferEntries(enriched.filter((entry) => (
    (transferCategory === 'all' || entry.category === transferCategory)
    && (!query || foldText(entry.name).includes(query))
  )));

  thumbObserver.disconnect();
  thumbQueue.clear();
  setListContent(visible.map((entry, index) => makeTransferRow(entry, transferCurrentPath, index)));
  if (!transferEntries.length) {
    if (filesSource === 'pc') showListMessage('Pasta vazia');
    else {
      showListMessage('Pasta vazia', 'Arraste arquivos do Windows para cá ou escolha no PC.', [
        { label: 'Enviar arquivos', run: () => pushToDevice('files') },
      ]);
    }
  } else if (!visible.length) {
    showListMessage('Nada encontrado', query
      ? `Nenhum item corresponde a “${transferQuery.trim()}”.`
      : `Nenhum item do tipo ${TRANSFER_CAT_LABELS[transferCategory]} nesta pasta.`, [
      {
        label: 'Limpar filtros',
        run: () => {
          resetTransferFilters();
          renderTransferList(transferEntries, transferCurrentPath);
          els.transferList.focus();
        },
      },
    ]);
  }

  // Só continua selecionado o que está à vista: nenhuma ação atinge um item escondido pelo filtro.
  const rows = transferRows();
  const pending = transferPendingNames;
  transferPendingNames = null;
  const chosen = pending
    ? rows.filter((li) => pending.includes(li.dataset.name))
    : rows.filter((li) => transferPicked.size && transferPicked.has(li.dataset.path));
  transferPicked = new Map(chosen.map((li) => [li.dataset.path, pickedFromEntry(li.transferEntry, li.dataset.path)]));
  if (!rowByPath.has(transferFocusPath) || pending) {
    transferFocusPath = chosen[0]?.dataset.path || '';
    transferAnchorPath = transferFocusPath;
  }
  // Numa sincronização, a prévia só recomeça se o próprio arquivo mudou.
  transferSelected = transferPicked.size === 1 ? [...transferPicked.values()][0] : null;
  syncTransferSelection({ keepPreview: !!before && before === versionOf(), skipHint });
  els.transferList.scrollTop = scrollTop;
  if (pending && chosen[0]) chosen[0].scrollIntoView({ block: 'nearest' });
}

/** O aviso “Listando…” só vale durante a leitura; erros e resultados ficam. */
function clearListingHint() {
  if (els.transferHint?.textContent.startsWith('Listando ')) setTransferHint(defaultTransferHint());
}

async function refreshTransferList(options = {}) {
  if (!els.transferPath) return;
  if (transferBusy && !options.force) return;

  if (filesSource === 'pc') {
    await refreshPcRoots();
    const fallback = getActivePcRoot()?.path || '';
    const pathValue = normalizeLocalPath(els.transferPath.value.trim() || pcCurrentPath || fallback);
    els.transferPath.value = pathValue;
    const restoreBusy = transferBusy;
    const root = getActivePcRoot();
    setTransferBusy(true, `Listando ${root?.label || 'PC'}…`);
    try {
      if (!window.api.pcList) {
        showListFailure('Arquivos do PC indisponíveis', 'Reinicie a app.');
        return;
      }
      const result = await window.api.pcList({ path: pathValue });
      if (result?.mediaServer) mediaServerInfo = result.mediaServer;
      syncFilesSourceButtons();
      if (!result?.success) {
        els.transferDevice.textContent = 'PC';
        showListFailure('Não foi possível abrir a pasta', result?.message);
        return;
      }
      // sincroniza raiz ativa
      const matched = pcRoots.find((r) => {
        const base = normalizeLocalPath(r.path).toLowerCase();
        const cur = normalizeLocalPath(result.path).toLowerCase();
        return cur === base || cur.startsWith(`${base}\\`) || cur.startsWith(`${base}/`);
      });
      if (matched) pcRootId = matched.id;
      els.transferPath.value = result.path;
      pcCurrentPath = result.path;
      els.transferDevice.textContent = mediaServerInfo?.browseUrl
        ? `servidor :${mediaServerInfo.port || 8788}`
        : 'PC local';
      renderTransferList(result.entries || [], result.path);
    } catch (err) {
      setTransferHint(err?.message || 'Erro ao listar pasta do PC.');
    } finally {
      setTransferBusy(false);
    clearListingHint();
      if (restoreBusy && options.keepBusyLabel) {
        setTransferHint(options.keepBusyLabel);
      }
    }
    return;
  }

  await refreshTransferRoots();
  els.transferPath.value = clampToFilesRoot(els.transferPath.value.trim() || DOWNLOAD_ROOT);
  const pathValue = els.transferPath.value;
  const restoreBusy = transferBusy;
  const root = getActiveTransferRoot();
  setTransferBusy(true, `Listando ${root?.label || 'Arquivos'}…`);
  try {
    const result = await window.api.transferList({ path: pathValue });
    if (!result?.success) {
      setFilesPhoneReady(!!result?.serial);
      if (result?.serial) {
        showListFailure('Não foi possível abrir a pasta', result.message);
        return;
      }
      els.transferDevice.textContent = 'Sem dispositivo';
      showListFailure('Nenhum celular conectado', result?.message || 'Conecte o celular com a depuração USB ativa.');
      return;
    }
    setFilesPhoneReady(true);
    els.transferPath.value = clampToFilesRoot(result.path);
    els.transferDevice.textContent = `Sincronizado · ${result.serial || 'Celular'}`;
    els.transferDevice.title = els.transferDevice.textContent;
    renderTransferList(result.entries || [], els.transferPath.value);
  } catch (err) {
    setTransferHint(err?.message || 'Erro ao listar pasta.');
  } finally {
    setTransferBusy(false);
    clearListingHint();
    if (restoreBusy && options.keepBusyLabel) {
      setTransferHint(options.keepBusyLabel);
    }
  }
}

/** Pergunta antes de substituir. Devolve os itens que devem seguir, ou null para não fazer nada. */
async function resolveTransferConflicts(direction, dir, paths) {
  const nameOf = (p) => String(p).split(/[\\/]/).pop();
  const answer = await window.api.transferResolveConflicts({ direction, dir, names: paths.map(nameOf) });
  if (!answer?.success) {
    setTransferHint(answer?.message || 'Não foi possível verificar o destino.', answer?.canceled ? '' : 'error');
    return null;
  }
  const keep = new Set(answer.keep);
  const next = paths.filter((p) => keep.has(nameOf(p)));
  if (!next.length) {
    setTransferHint('Nada a transferir: todos os itens já existem no destino.');
    return null;
  }
  return next;
}

/** Envia caminhos do PC (seletor, arrastar ou aba PC) para uma pasta do celular. */
async function sendFilesToDevice(paths, destPath) {
  if (transferBusy || !paths.length) return;
  setTransferBusy(true, 'Verificando o destino…');
  try {
    const files = await resolveTransferConflicts('push', destPath, paths);
    if (!files) return;
    const firstName = files[0].split(/[\\/]/).pop();
    setTransferProgress({
      active: true,
      status: 'running',
      phase: 'push',
      indeterminate: true,
      percent: 0,
      current: 1,
      total: files.length,
      name: firstName,
      canCancel: true,
      label: files.length > 1 ? `Enviando ${files.length} itens…` : `Enviando: ${firstName}`,
    });
    setTransferHint(`Destino no celular: ${filesBreadcrumb(destPath)}`);
    const result = await window.api.transferPush({ remoteDir: destPath, files });
    const msg = result?.message || (result?.success ? 'Enviado.' : 'Falha no envio.');
    // Mesmo com falha ou cancelamento, parte dos itens pode ter chegado: a lista mostra o que existe.
    if (filesSource === 'phone') {
      if (result?.success && destPath === transferCurrentPath) {
        resetTransferFilters();
        transferPendingNames = files.map((p) => p.split(/[\\/]/).pop());
      }
      setTransferBusy(false);
      await refreshTransferList({ force: true });
    }
    setTransferHint(msg, result?.success ? 'ok' : (result?.canceled ? 'warn' : 'error'));
  } catch (err) {
    setTransferHint(err?.message || 'Falha no envio.', 'error');
  } finally {
    transferCanceling = false;
    setTransferBusy(false);
  }
}

async function pushToDevice(kind = 'files') {
  if (transferBusy || filesSource === 'pc') return;
  const isFolder = kind === 'folder';
  const destPath = clampToFilesRoot(els.transferPath.value.trim() || DOWNLOAD_ROOT);
  let files = [];
  setTransferBusy(true, isFolder ? 'Escolha a pasta no PC…' : 'Escolha os arquivos no PC…');
  try {
    const picked = await (isFolder ? window.api.transferChooseFolder() : window.api.transferChooseFiles());
    if (picked?.success) files = picked.files;
    else setTransferHint(defaultTransferHint());
  } catch (err) {
    setTransferHint(err?.message || 'Falha ao escolher arquivos.', 'error');
  } finally {
    setTransferBusy(false);
  }
  await sendFilesToDevice(files, destPath);
}

/** Aba PC: envia a seleção para a pasta Download do celular. */
function sendPcSelection() {
  return sendFilesToDevice([...transferPicked.keys()], DOWNLOAD_ROOT);
}

async function openSelectedItem() {
  const item = transferSelected;
  if (!item || transferBusy) return;
  if (item.isDir) {
    navigateTransfer(item.path);
    return;
  }
  if (filesSource === 'pc') {
    await runFileAction(window.api.openPath, item.path);
    return;
  }
  if (!canOpenPicked()) {
    setTransferHint('Este tipo de arquivo não abre direto. Use Baixar.', 'warn');
    return;
  }
  setTransferBusy(true, `Abrindo: ${item.name}`);
  try {
    const result = await window.api.transferOpen({ remotePath: item.path });
    if (result?.success) setTransferHint('Aberto como cópia temporária. Para guardar ou editar, use Baixar.', 'ok');
    else setTransferHint(result?.message || 'Não foi possível abrir.', result?.canceled ? 'warn' : 'error');
  } catch (err) {
    setTransferHint(err?.message || 'Não foi possível abrir.', 'error');
  } finally {
    transferCanceling = false;
    setTransferBusy(false);
  }
}

async function pullFromDevice() {
  if (filesSource === 'pc' || transferBusy || !transferPicked.size) return;
  const paths = [...transferPicked.keys()];
  setTransferBusy(true, 'Escolha a pasta de destino no PC…');
  try {
    const dest = await window.api.transferChooseSaveDir();
    if (!dest?.success) {
      setTransferHint(defaultTransferHint());
      return;
    }
    const remotePaths = await resolveTransferConflicts('pull', dest.dir, paths);
    if (!remotePaths) return;
    const firstName = remotePaths[0].split('/').pop();
    setTransferProgress({
      active: true,
      status: 'running',
      phase: 'pull',
      indeterminate: true,
      percent: 0,
      name: firstName,
      canCancel: true,
      label: remotePaths.length > 1 ? `Baixando ${remotePaths.length} itens…` : `Baixando: ${firstName}`,
    });
    setTransferHint(`Salvando no PC: ${dest.dir}`);
    const result = await window.api.transferPull({ remotePaths, localDir: dest.dir });
    if (result?.success) {
      setTransferHint(result.message, 'ok');
      const saved = result.localPaths || [];
      showNotice({
        title: saved.length === 1 ? 'Download concluído' : `${saved.length} itens baixados`,
        text: saved.length === 1 ? saved[0] : dest.dir,
        actions: [{ label: 'Mostrar na pasta', run: () => runFileAction(window.api.showInFolder, saved[0] || dest.dir) }],
      });
    } else {
      setTransferHint(result?.message || 'Falha no download.', result?.canceled ? 'warn' : 'error');
    }
  } catch (err) {
    setTransferHint(err?.message || 'Falha no download.', 'error');
  } finally {
    transferCanceling = false;
    setTransferBusy(false);
  }
}

if (els.btnTransferRefresh) {
  els.btnTransferRefresh.addEventListener('click', () => refreshTransferList());
}
els.btnTransferOpen.addEventListener('click', openSelectedItem);
els.btnDetails.addEventListener('click', () => setDetailsOpen(!detailsOpen));
setDetailsOpen(detailsOpen);
// Botão “voltar” do mouse.
window.addEventListener('mouseup', (e) => {
  if (e.button === 3 && !els.transferPanel.hidden) goBackInFiles();
});
if (els.transferSource) {
  els.transferSource.querySelectorAll('[data-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchFilesSource(btn.getAttribute('data-source') || 'phone');
    });
  });
}
function setRemoteFeedback(text, tone = '') {
  if (!els.remoteFeedback) return;
  els.remoteFeedback.textContent = text;
  els.remoteFeedback.className = `field-hint ${tone}`.trim();
}

if (els.btnOpenMediaServer) {
  els.btnOpenMediaServer.addEventListener('click', async () => {
    const url = remoteServerUrl || mediaServerInfo?.mobileUrl || mediaServerInfo?.browseUrl;
    if (url && window.api.openExternal) {
      try {
        await window.api.openExternal(url);
        setRemoteFeedback('Aberto no navegador', 'ok');
        return;
      } catch (_) { /* fallback */ }
    }
    if (!window.api.openMediaServer) return;
    try {
      const result = await window.api.openMediaServer();
      if (result?.success) {
        setRemoteFeedback('Aberto no navegador', 'ok');
      } else {
        setRemoteFeedback(result?.message || 'Servidor de mídia indisponível.', 'error');
      }
    } catch (err) {
      setRemoteFeedback(err?.message || 'Falha ao abrir servidor.', 'error');
    }
  });
}
if (els.transferRoots) {
  els.transferRoots.querySelectorAll('[data-root]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTransferRoot(btn.getAttribute('data-root'));
    });
  });
}
if (els.btnTransferPushFiles) {
  els.btnTransferPushFiles.addEventListener('click', () => pushToDevice('files'));
}
if (els.btnTransferPushFolder) {
  els.btnTransferPushFolder.addEventListener('click', () => pushToDevice('folder'));
}
if (els.btnTransferPull) {
  els.btnTransferPull.addEventListener('click', () => pullFromDevice());
}
if (els.btnTransferCancel) {
  els.btnTransferCancel.hidden = true;
  els.btnTransferCancel.disabled = true;
  els.btnTransferCancel.addEventListener('click', () => {
    cancelTransfer();
  });
}
els.transferType.addEventListener('change', () => {
  transferCategory = els.transferType.value;
  renderTransferList(transferEntries, transferCurrentPath);
});
if (window.api.onTransferProgress) {
  window.api.onTransferProgress((data) => {
    if (!data || data.active === false) {
      const wasCanceled = !!(data?.canceled || transferCanceling);
      transferCanceling = false;
      hideTransferProgress();
      if (wasCanceled) setTransferHint('Transferência cancelada.', 'warn');
      return;
    }
    if (transferCanceling && data.status !== 'canceling') return;
    setTransferProgress(data);
    // Hint mostra destino/contexto; a barra mostra o arquivo actual.
    if (data.etaLabel && !transferCanceling) {
      // mantém o hint de destino; ETA fica na barra
    }
  });
}

/* —— Teclado (desktop) —— */

/** Grupos de opções: um só Tab stop; setas percorrem. Na conexão só movem o foco, pois ativar liga ao ADB. */
document.querySelectorAll('.mode-switch').forEach((group) => {
  const buttons = [...group.querySelectorAll('.mode-btn')];
  const focusOnly = buttons.includes(els.connUsb);
  const syncTabStops = () => {
    const current = buttons.find((b) => b.classList.contains('active')) || buttons[0];
    buttons.forEach((b) => { b.tabIndex = b === current ? 0 : -1; });
  };
  syncTabStops();
  const observer = new MutationObserver(syncTabStops);
  buttons.forEach((b) => observer.observe(b, { attributes: true, attributeFilter: ['class'] }));
  group.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const enabled = buttons.filter((b) => !b.disabled);
    const index = enabled.indexOf(document.activeElement);
    if (index < 0) return;
    const next = enabled[(index + step + enabled.length) % enabled.length];
    next.focus();
    if (!focusOnly) next.click();
  });
});

let typeAheadText = '';
let typeAheadTimer = null;

if (els.transferList) {
  const list = els.transferList;
  const rowOf = (e) => e.target.closest?.('li[data-path]');

  list.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    const li = rowOf(e);
    if (!li) clearTransferPick();
    else if (e.shiftKey) pickTransferRow(li, 'range');
    else if (e.ctrlKey || e.target.closest('.xfer-check')) pickTransferRow(li, 'toggle');
    else pickTransferRow(li);
  });
  list.addEventListener('dblclick', (e) => {
    if (e.ctrlKey || e.shiftKey || e.target.closest('.xfer-check')) return;
    openTransferRow(rowOf(e));
  });

  list.addEventListener('keydown', (e) => {
    if (transferBusy || e.altKey || e.metaKey || e.target !== list) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      goUpInFiles();
      return;
    }
    const items = transferRows();
    if (!items.length) return;
    if (e.ctrlKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      pickAllTransferRows();
      return;
    }
    const index = items.findIndex((li) => li.dataset.path === transferFocusPath);
    const last = items.length - 1;
    const grid = filesView === 'grid';
    const row = grid ? getComputedStyle(list).gridTemplateColumns.split(' ').length : 1;
    const page = grid ? row * 3 : 10;
    const down = index < 0 ? 0 : index + row;
    const targets = {
      ArrowDown: Math.min(down, last),
      ArrowUp: index < 0 ? last : (index - row < 0 && grid ? index : Math.max(index - row, 0)),
      ...(grid && { ArrowRight: Math.min(index + 1, last), ArrowLeft: Math.max(index - 1, 0) }),
      PageDown: Math.min(Math.max(index, 0) + page, last),
      PageUp: Math.max(index - page, 0),
      Home: 0,
      End: last,
    };
    if (e.key in targets) {
      e.preventDefault();
      const mode = e.shiftKey ? 'range' : (e.ctrlKey ? 'focus' : 'single');
      pickTransferRow(items[targets[e.key]], mode, { previewDelay: 220 });
    } else if (e.key === ' ' && !typeAheadText) {
      e.preventDefault();
      pickTransferRow(items[Math.max(index, 0)], 'toggle');
    } else if (e.ctrlKey) {
      // Os restantes atalhos com Ctrl são globais.
    } else if (e.key === 'Escape' && transferPicked.size) {
      e.preventDefault();
      clearTransferPick();
    } else if (e.key === 'Enter' && index >= 0) {
      e.preventDefault();
      if (transferPicked.size > 1) pressIfAvailable(els.btnTransferPull);
      else openTransferRow(items[index]);
    } else if (e.key.length === 1) {
      e.preventDefault();
      typeAheadText += e.key.toLowerCase();
      clearTimeout(typeAheadTimer);
      typeAheadTimer = setTimeout(() => { typeAheadText = ''; }, 600);
      // Uma letra avança para o próximo; várias refinam a partir do atual.
      const start = Math.max(typeAheadText.length === 1 ? index + 1 : index, 0);
      const ordered = [...items.slice(start), ...items.slice(0, start)];
      pickTransferRow(ordered.find((li) => li.dataset.name.toLowerCase().startsWith(typeAheadText)), 'single', { previewDelay: 220 });
    }
  });

  els.transferSelectAll.addEventListener('change', () => {
    if (els.transferSelectAll.checked) pickAllTransferRows();
    else clearTransferPick();
  });

  document.querySelectorAll('#filesHead [data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sort;
      transferSort = key === transferSort.key
        ? { key, dir: -transferSort.dir }
        : { key, dir: SORT_COLUMNS[key].firstDir };
      localStorage.setItem('clevenrec.files.sort', JSON.stringify(transferSort));
      syncSortHeaders();
      if (transferEntries.length) renderTransferList(transferEntries, transferCurrentPath);
    });
  });
  syncSortHeaders();

  const applySearch = () => {
    transferQuery = els.transferSearch.value;
    if (transferEntries.length) renderTransferList(transferEntries, transferCurrentPath);
  };
  els.transferSearch.addEventListener('input', applySearch);
  els.transferSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (els.transferSearch.value) {
        els.transferSearch.value = '';
        applySearch();
      } else list.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      list.focus();
      if (!transferPicked.size) pickTransferRow(transferRows()[0], 'single', { previewDelay: 220 });
    }
  });
  els.btnTransferSendPc.addEventListener('click', sendPcSelection);
}

/* —— Menu de contexto —— */

function closeFilesMenu({ refocus = false } = {}) {
  if (els.filesMenu.hidden) return;
  els.filesMenu.hidden = true;
  if (refocus) els.transferList.focus();
}

async function copyPickedPaths() {
  try {
    await navigator.clipboard.writeText([...transferPicked.keys()].join('\n') || transferCurrentPath);
    setTransferHint(transferPicked.size > 1 ? 'Caminhos copiados.' : 'Caminho copiado.', 'ok');
  } catch (_) {
    setTransferHint('Não foi possível copiar.', 'error');
  }
}

function filesMenuItems() {
  const count = transferPicked.size;
  const pc = filesSource === 'pc';
  if (!count) {
    return [
      !pc && { label: 'Enviar arquivos…', keys: 'Ctrl+U', disabled: !filesPhoneReady, run: () => pushToDevice('files') },
      !pc && { label: 'Enviar pasta…', disabled: !filesPhoneReady, run: () => pushToDevice('folder') },
      { label: 'Selecionar tudo', keys: 'Ctrl+A', disabled: !transferRows().length, run: pickAllTransferRows },
      { label: 'Atualizar', keys: 'F5', run: () => refreshTransferList() },
    ].filter(Boolean);
  }
  const single = transferSelected;
  return [
    canOpenPicked() && { label: single.isDir ? 'Abrir pasta' : 'Abrir arquivo', keys: 'Enter', run: openSelectedItem },
    pc && single && { label: 'Mostrar no Explorador', run: () => runFileAction(window.api.showInFolder, single.path) },
    pc && { label: count > 1 ? `Enviar ${count} itens ao celular` : 'Enviar ao celular', disabled: !filesPhoneReady, run: sendPcSelection },
    !pc && { label: count > 1 ? `Baixar ${count} itens…` : 'Baixar…', keys: 'Ctrl+S', run: pullFromDevice },
    { label: count > 1 ? 'Copiar caminhos' : 'Copiar caminho', run: copyPickedPaths },
  ].filter(Boolean);
}

function openFilesMenu(x, y) {
  const menu = els.filesMenu;
  menu.replaceChildren(...filesMenuItems().map(({ label, keys, disabled, run }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.tabIndex = -1;
    btn.disabled = !!disabled;
    const text = document.createElement('span');
    text.textContent = label;
    btn.append(text);
    if (keys) {
      const kbd = document.createElement('kbd');
      kbd.textContent = keys;
      btn.append(kbd);
    }
    btn.addEventListener('click', () => {
      closeFilesMenu({ refocus: true });
      run();
    });
    return btn;
  }));
  menu.hidden = false;
  menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 8))}px`;
  menu.querySelector('button:not(:disabled)')?.focus();
}

if (els.filesMenu && els.transferList) {
  els.transferList.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (transferBusy) return;
    // Teclado (Menu / Shift+F10): o alvo é a própria lista, então abre junto ao item em foco.
    const byKeyboard = e.button !== 2;
    const li = byKeyboard
      ? transferRows().find((row) => row.dataset.path === transferFocusPath)
      : e.target.closest('li[data-path]');
    if (li && !transferPicked.has(li.dataset.path)) pickTransferRow(li);
    else if (!li) clearTransferPick();
    const box = (li || els.transferList).getBoundingClientRect();
    if (byKeyboard) openFilesMenu(box.left + 48, li ? box.bottom : box.top + 8);
    else openFilesMenu(e.clientX, e.clientY);
  });
  els.filesMenu.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      closeFilesMenu({ refocus: true });
      return;
    }
    const items = [...els.filesMenu.querySelectorAll('button:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[next].focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!els.filesMenu.contains(e.target)) closeFilesMenu();
  });
  window.addEventListener('blur', () => closeFilesMenu());
  window.addEventListener('resize', () => closeFilesMenu());
}

/* —— Arrastar do Windows —— */

let dropRow = null;

function setDropTarget(active, row = null) {
  els.filesTable.classList.toggle('is-drop', active && !row);
  if (dropRow !== row) {
    dropRow?.classList.remove('is-drop');
    row?.classList.add('is-drop');
    dropRow = row;
  }
}

function canDropFiles(e) {
  return filesSource === 'phone' && filesPhoneReady && !transferBusy && !els.transferPanel.hidden
    && [...(e.dataTransfer?.types || [])].includes('Files')
    && els.filesTable.contains(e.target);
}

// Fora da lista o arquivo é recusado: sem isto, o Electron abriria o arquivo no lugar da app.
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  const ok = canDropFiles(e);
  e.dataTransfer.dropEffect = ok ? 'copy' : 'none';
  setDropTarget(ok, ok ? e.target.closest?.('li[data-dir="1"]') : null);
  if (ok) {
    const dest = dropRow ? dropRow.dataset.path : transferCurrentPath;
    setTransferHint(`Solte para enviar para ${filesBreadcrumb(dest)}`);
  }
});
document.addEventListener('dragleave', (e) => {
  if (e.relatedTarget) return;
  setDropTarget(false);
  if (!transferBusy) setTransferHint(defaultTransferHint());
});
document.addEventListener('drop', (e) => {
  e.preventDefault();
  const ok = canDropFiles(e);
  const dest = dropRow ? dropRow.dataset.path : transferCurrentPath;
  setDropTarget(false);
  if (!ok) return;
  const paths = [...e.dataTransfer.files].map((file) => window.api.pathForFile(file)).filter(Boolean);
  if (paths.length) sendFilesToDevice(paths, dest);
  else setTransferHint('Esse item não é um arquivo do PC.', 'warn');
});

/** Aciona um botão só se estiver visível e ativo. */
function pressIfAvailable(btn) {
  if (!btn || btn.disabled || btn.offsetParent === null) return false;
  btn.click();
  return true;
}

document.addEventListener('keydown', (e) => {
  const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
  const plain = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey;
  const key = e.key.toLowerCase();
  let action = null;
  if (ctrl && !e.shiftKey && VIEW_KEYS[Number(key) - 1]) action = () => showView(VIEW_KEYS[Number(key) - 1]);
  else if (plain && key === 'f9') action = () => pressIfAvailable(els.btnStart) || pressIfAvailable(els.btnStop);
  else if (plain && key === 'f8') action = () => pressIfAvailable(els.btnPause);
  // Ctrl+R recarregaria a janela a meio de uma gravação: aqui atualiza só a lista.
  else if ((plain && key === 'f5') || (ctrl && key === 'r')) action = () => pressIfAvailable(els.btnTransferRefresh);
  else if (ctrl && !e.shiftKey && key === 'u') action = () => pressIfAvailable(els.btnTransferPushFiles);
  else if (ctrl && !e.shiftKey && key === 'f') {
    action = () => {
      if (els.transferPanel.hidden) return;
      els.transferSearch.focus();
      els.transferSearch.select();
    };
  } else if (ctrl && !e.shiftKey && key === 's') action = () => pressIfAvailable(els.btnTransferPull);
  else if (ctrl && !e.shiftKey && key === 'o') action = () => pressIfAvailable(els.btnTransferOpen);
  else if (e.altKey && !e.ctrlKey && key === 'p') action = () => pressIfAvailable(els.btnDetails);
  else if (e.altKey && !e.ctrlKey && key === 'arrowleft') action = () => els.transferPanel.hidden || goBackInFiles();
  else if (e.altKey && !e.ctrlKey && key === 'arrowup') action = () => els.transferPanel.hidden || goUpInFiles();
  if (!action) return;
  e.preventDefault();
  if (!e.repeat) action();
});

syncFilesSourceButtons();
syncTransferNav();
updateTransferActions();

/* —— Celular ligado ou desligado —— */

const DEVICE_POLL_MS = 5000;
let deviceKey = null;
let devicePollBusy = false;

/** Reage a ligar/desligar o celular sem exigir “Atualizar”. Só age quando algo muda. */
async function pollDevice() {
  if (devicePollBusy || document.hidden || isConnecting || isActive || isFinalizing || transferBusy) return;
  devicePollBusy = true;
  try {
    const askedFor = connection;
    const result = await window.api.transferDevices();
    if (isConnecting || isActive || transferBusy || askedFor !== connection) return;
    setFilesPhoneReady(!!result?.success);
    const isWifi = connection === 'wifi';
    const ready = (result?.devices || []).some((d) => String(d.serial).includes(':') === isWifi);
    const key = [connection, ready, result?.serial || '', result?.success ? '' : result?.message].join('|');
    if (key === deviceKey) return;
    const firstCheck = deviceKey === null;
    deviceKey = key;
    if (ready) setConnStatus(`Celular conectado por ${connLabel()}`, 'ok');
    else if (!isWifi) {
      connFeedback = { text: '', state: '' };
      setConnStatus(result?.success === false && !/^Nenhum/.test(result.message || '')
        ? result.message.replace(/\s*\n+\s*/g, ' ')
        : 'Nenhum celular no cabo. Conecte-o com a depuração USB ativa.');
    } else if (!firstCheck) {
      connFeedback = { text: '', state: '' };
      setConnStatus(idleConnHint(true));
    }
    if (!firstCheck && filesSource === 'phone') refreshTransferList();
  } catch (_) {
    /* a próxima verificação tenta de novo */
  } finally {
    devicePollBusy = false;
  }
}

if (window.api.transferDevices) {
  setTimeout(pollDevice, 2500);
  setInterval(pollDevice, DEVICE_POLL_MS);
  document.addEventListener('visibilitychange', pollDevice);
}

/* —— Pasta aberta em sincronia com o celular —— */

const FOLDER_SYNC_MS = 4000;
let folderSyncBusy = false;

/** Um filtro ou uma busca não pode esconder, em silêncio, o que acabou de chegar ao celular. */
function announceHiddenArrivals(arrivals) {
  const shown = new Set(transferRows().map((li) => li.dataset.name));
  const hidden = arrivals.filter((entry) => !shown.has(entry.name)).length;
  if (!hidden) return;
  const cause = [transferCategory !== 'all' && 'pelo filtro', transferQuery.trim() && 'pela busca'].filter(Boolean).join(' e ');
  setTransferHint(`${plural(hidden, 'item novo', 'itens novos')} no celular, fora da vista ${cause}.`, 'warn');
}

/** Relê a pasta aberta e só redesenha se algo mudou no celular. Seleção, rolagem e prévia ficam. */
async function syncOpenFolder() {
  const idle = () => filesSource === 'phone' && filesPhoneReady && !transferBusy
    && !document.hidden && !els.transferPanel.hidden && els.filesMenu.hidden;
  if (folderSyncBusy || isConnecting || isFinalizing || !idle()) return;
  folderSyncBusy = true;
  const path = els.transferPath.value;
  try {
    const result = await window.api.transferList({ path });
    if (!idle() || path !== els.transferPath.value) return;
    if (result?.success) {
      if (JSON.stringify(result.entries) !== JSON.stringify(transferEntries)) {
        const known = new Set(transferEntries.map((entry) => entry.name));
        renderTransferList(result.entries, path, { quiet: true });
        announceHiddenArrivals(result.entries.filter((entry) => !known.has(entry.name)));
      }
    } else if (/No such file/i.test(result?.message || '') && !isFilesRoot(path)) {
      els.transferPath.value = path.slice(0, path.lastIndexOf('/'));
      await refreshTransferList();
      setTransferHint(`A pasta “${path.split('/').pop()}” não existe mais no celular.`, 'warn');
    }
  } catch (_) {
    /* a próxima leitura tenta de novo */
  } finally {
    folderSyncBusy = false;
  }
}

if (window.api.transferList) {
  setInterval(syncOpenFolder, FOLDER_SYNC_MS);
  document.addEventListener('visibilitychange', syncOpenFolder);
}

// Auto-refresh leve ao abrir
setTimeout(() => {
  if (window.api.getMediaServerInfo) {
    window.api.getMediaServerInfo().then((info) => {
      if (info?.url || info?.browseUrl || info?.mobileUrl) mediaServerInfo = info;
      if (info?.mobileUrl) remoteServerUrl = info.mobileUrl;
      syncOpenServerButton();
      syncFilesSourceButtons();
    }).catch(() => {});
  }
  if (window.api.transferList) refreshTransferList();
}, 1200);
