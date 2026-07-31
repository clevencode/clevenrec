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
  btnPauseIcon: document.getElementById('btnPauseIcon'),
  btnStop: document.getElementById('btnStop'),
  statusPill: document.getElementById('statusPill'),
  statusText: document.getElementById('statusText'),
  recordTimer: document.getElementById('recordTimer'),
  recClock: document.getElementById('recClock'),
  recClockState: document.getElementById('recClockState'),
  recClockTime: document.getElementById('recClockTime'),
  hintText: document.getElementById('hintText'),
  connStatus: document.getElementById('connStatus'),
  qualityTitle: document.getElementById('qualityTitle'),
  qualityHint: document.getElementById('qualityHint'),
  remoteUrl: document.getElementById('remoteUrl'),
  remoteQr: document.getElementById('remoteQr'),
  btnCopyRemote: document.getElementById('btnCopyRemote'),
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
  transferCats: document.getElementById('transferCats'),
  transferRoots: document.getElementById('transferRoots'),
  transferSource: document.getElementById('transferSource'),
  btnOpenMediaServer: document.getElementById('btnOpenMediaServer'),
  transferServerQr: document.getElementById('transferServerQr'),
  transferServerQrImg: document.getElementById('transferServerQrImg'),
  transferServerQrUrl: document.getElementById('transferServerQrUrl'),
  btnCopyServerQr: document.getElementById('btnCopyServerQr'),
  transferPreview: document.getElementById('transferPreview'),
  transferPreviewFrame: document.getElementById('transferPreviewFrame'),
  transferPreviewIcon: document.getElementById('transferPreviewIcon'),
  transferPreviewImg: document.getElementById('transferPreviewImg'),
  transferPreviewName: document.getElementById('transferPreviewName'),
  transferPreviewInfo: document.getElementById('transferPreviewInfo'),
  transferPreviewMedia: document.getElementById('transferPreviewMedia'),
  transferPreviewAudio: document.getElementById('transferPreviewAudio'),
  transferPreviewVideo: document.getElementById('transferPreviewVideo'),
  transferPreviewPdf: document.getElementById('transferPreviewPdf'),
  transferPreviewText: document.getElementById('transferPreviewText'),
  btnTransferUp: document.getElementById('btnTransferUp'),
  btnTransferRefresh: document.getElementById('btnTransferRefresh'),
  btnTransferPushFiles: document.getElementById('btnTransferPushFiles'),
  btnTransferPushFolder: document.getElementById('btnTransferPushFolder'),
  btnTransferPull: document.getElementById('btnTransferPull'),
  transferPanel: document.getElementById('transferPanel'),
};

let mode = 'capture';
let connection = 'usb';
/** Último feedback de conexão (não apagar ao só redesenhar a UI). */
let connFeedback = { text: '', state: '' };
let screenBehavior = 'keep'; // keep | default | off
let isActive = false;
let isPaused = false;
let isFinalizing = false;
let isConnecting = false;
let sessionHadAudio = false;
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
  none: 'Sem faixa de áudio — só o vídeo do scrcpy.',
  'pc-desktop': 'Só áudio interno do computador (Desktop Audio no OBS).',
  'pc-mic': 'Só microfone do computador (Mic/Aux no OBS).',
  'pc-both': 'Áudio interno + microfone juntos no OBS — sync ao parar.',
  phone: 'Áudio interno do celular via scrcpy — sem OBS.',
  'phone-mic': 'Áudio do celular + microfone do PC (OBS) — mix ao encerrar.',
};

const PAUSE_ICON = '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>';
const RESUME_ICON = '<path d="M8 5v14l11-7z"/>';
const STOP_BTN_HTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>
    Encerrar
  `;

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
  if (els.recordTimer) {
    const showPill = isActive && mode === 'record';
    els.recordTimer.hidden = !showPill;
    if (showPill) els.recordTimer.textContent = text;
  }
  if (els.recClockTime) els.recClockTime.textContent = text;
  if (els.recClockState) {
    els.recClockState.textContent = isPaused ? 'Pausado' : (isFinalizing ? 'A finalizar' : 'Gravando');
  }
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
  if (els.recordTimer) {
    els.recordTimer.hidden = true;
    els.recordTimer.textContent = '00:00:00';
  }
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

function withAudioSelected() {
  return getAudioSource() !== 'none';
}

function updateSessionCopy() {
  const isRecord = mode === 'record';
  const audio = getAudioSource();

  if (els.modeHint) {
    els.modeHint.textContent = isRecord
      ? 'Gravar salva um arquivo no PC.'
      : 'Capturar só espelha a tela — sem arquivo, sem OBS.';
  }

  if (els.qualityTitle) {
    els.qualityTitle.textContent = isRecord ? 'Qualidade do arquivo' : 'Qualidade do espelho';
  }
  if (els.qualityHint) {
    els.qualityHint.textContent = isRecord
      ? 'Bitrate, FPS e resolução do vídeo gravado pelo scrcpy.'
      : 'Afeta só o espelhamento na tela — nada é salvo.';
  }

  if (els.hintText) {
    if (!isRecord) {
      els.hintText.textContent = `Capturar via ${connLabel()}: espelha a tela, sem arquivo.`;
    } else if (audio === 'pc-desktop') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo + áudio interno do PC → sync.`;
    } else if (audio === 'pc-mic') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo + microfone do PC → sync.`;
    } else if (audio === 'pc-both') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo + interno e microfone → sync.`;
    } else if (audio === 'phone') {
      els.hintText.textContent = `Gravar via ${connLabel()}: vídeo + áudio interno do celular.`;
    } else if (audio === 'phone-mic') {
      els.hintText.textContent = `Gravar via ${connLabel()}: celular + microfone do PC → mix.`;
    } else {
      els.hintText.textContent = `Gravar via ${connLabel()}: só vídeo scrcpy.`;
    }
  }

  if (!isActive && els.filePath && isRecord) {
    const current = els.filePath.textContent || '';
    const isResult = /^(Salvo:|Pronto:|Vídeo guardado|Próximo:)/.test(current);
    if (!isResult) {
      if (audio === 'pc-desktop') {
        els.filePath.textContent = 'Ao encerrar: junta vídeo + áudio interno (−sync)';
      } else if (audio === 'pc-mic') {
        els.filePath.textContent = 'Ao encerrar: junta vídeo + microfone (−sync)';
      } else if (audio === 'pc-both') {
        els.filePath.textContent = 'Ao encerrar: junta vídeo + interno e microfone (−sync)';
      } else if (audio === 'phone-mic') {
        els.filePath.textContent = 'Ao encerrar: mistura celular + microfone (−sync)';
      } else if (audio === 'phone') {
        els.filePath.textContent = 'Ao encerrar: guarda vídeo com áudio do celular';
      } else {
        els.filePath.textContent = 'Ao encerrar: guarda só o vídeo scrcpy';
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
    els.wifiHint.textContent = 'Digite só o IP. Na 1ª vez, USB + Depuração para autorizar (tcpip 5555).';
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
  els.modeCapture.setAttribute('aria-selected', (!isRecord).toString());
  els.modeRecord.setAttribute('aria-selected', isRecord.toString());

  document.querySelectorAll('.record-only').forEach((el) => {
    el.classList.toggle('hidden', !isRecord);
  });

  els.btnStartLabel.textContent = isRecord ? 'Iniciar gravação' : 'Iniciar captura';

  updateSessionCopy();
  syncAudioUI();
  syncScreenUI();
}

function applyConnectionUI({ preserveStatus = false } = {}) {
  const isWifi = connection === 'wifi';
  els.connUsb.classList.toggle('active', !isWifi);
  els.connWifi.classList.toggle('active', isWifi);
  els.connUsb.setAttribute('aria-selected', (!isWifi).toString());
  els.connWifi.setAttribute('aria-selected', isWifi.toString());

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
  [
    els.modeCapture, els.modeRecord, els.connUsb, els.connWifi, els.wifiAddress,
    els.btnClearWifi, els.btnConnectWifi, els.bitrate, els.maxFps, els.maxSize, els.format,
    els.audioOff, els.audioPc, els.audioPhone, els.audioPcDesktop, els.audioPcMic, els.audioPcBoth,
    els.phoneMicAlso, els.btnFolder, els.screenKeep, els.screenDefault, els.screenOff,
  ].forEach((el) => {
    if (el) el.disabled = !enabled;
  });
  document.querySelectorAll('.phy-select').forEach((wrap) => {
    const trigger = wrap.querySelector('.phy-select-trigger');
    const select = wrap.querySelector('select');
    if (trigger) trigger.disabled = !enabled || !!select?.disabled;
    wrap.classList.toggle('is-disabled', !enabled);
  });
  syncAudioUI();
  syncScreenUI();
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
      menu.querySelectorAll('.phy-select-option').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.value === select.value);
      });
      trigger.disabled = !!select.disabled;
    }

    function rebuildOptions() {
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
        });
        menu.appendChild(btn);
      });
      syncFromSelect();
    }

    function positionMenu() {
      const r = trigger.getBoundingClientRect();
      const menuH = Math.min(240, window.innerHeight * 0.42);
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
      const options = Array.from(menu.querySelectorAll('.phy-select-option'));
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
    rebuildOptions();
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
  if (els.btnPauseIcon) {
    els.btnPauseIcon.innerHTML = paused ? RESUME_ICON : PAUSE_ICON;
  }
}

function setFinalizeUI(phasePayload = {}) {
  isFinalizing = true;
  const phase = phasePayload.phase || 'stopping';
  const label = phasePayload.label
    || (phase === 'syncing'
      ? 'SINCRONIZANDO (COMPLETO)'
      : phase === 'joining'
        ? 'JUNTANDO SEGMENTOS'
        : 'ENCERRANDO');

  if (els.statusPill) {
    els.statusPill.classList.add('active', 'finalizing');
    els.statusPill.classList.remove('paused');
  }
  if (els.statusText) els.statusText.textContent = label;
  if (els.recordTimer) els.recordTimer.hidden = mode !== 'record';
  if (els.recClock && mode === 'record') {
    els.recClock.hidden = false;
    els.recClock.classList.add('visible');
    els.recClock.classList.remove('is-paused');
    if (els.recClockState) {
      els.recClockState.textContent = phase === 'syncing' ? 'A sincronizar' : 'A finalizar';
    }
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
    if (phase === 'syncing') els.btnStop.textContent = 'Sync completo…';
    else if (phase === 'joining') els.btnStop.textContent = 'Juntando…';
    else els.btnStop.textContent = 'Encerrando…';
  }
  if (els.btnStart) els.btnStart.style.display = 'none';

  if (els.filePath) {
    els.filePath.classList.remove('is-ok', 'is-warn');
    els.filePath.textContent = phasePayload.message
      || (phase === 'syncing'
        ? 'A sincronizar sem cortar vídeo nem áudio…'
        : phase === 'joining'
          ? 'A juntar segmentos…'
          : 'A encerrar a captura…');
  }
}

function applyStopResult(result = {}) {
  isFinalizing = false;
  setActiveState(false);
  if (els.filePath) {
    els.filePath.classList.remove('is-ok', 'is-warn');
    if (result.videoPath) {
      let prefix = 'Salvo: ';
      if (result.synced && result.complete !== false) prefix = 'Salvo (sync completo): ';
      else if (result.synced) prefix = 'Salvo (sync): ';
      else if (result.mergeOk === false) prefix = 'Salvo (sem sync): ';
      els.filePath.textContent = prefix + result.videoPath;
      els.filePath.classList.add(result.mergeOk === false ? 'is-warn' : 'is-ok');
    } else {
      els.filePath.textContent = result.message || 'Captura encerrada';
    }
  }
  if (els.statusText && result.mergeOk === false) {
    els.statusText.textContent = 'Guardado · sync incompleto';
  } else if (els.statusText && result.synced) {
    els.statusText.textContent = 'Pronto · sync completo';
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

  const result = await window.api.activateConnection({
    connection: next,
    wifiAddress: getWifiAddressForApi(),
  });

  isConnecting = false;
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

  els.btnStart.disabled = true;
  els.btnStartLabel.textContent = 'Iniciando...';

  const settings = getSettings();
  sessionAudioSource = settings.mode === 'record' ? settings.audioSource : 'none';
  sessionHadAudio = usesObsAudio(sessionAudioSource);
  const result = await window.api.startRecording(settings);

  if (result.success) {
    setActiveState(true, result);
  } else {
    sessionHadAudio = false;
    sessionAudioSource = 'none';
    alert(result.message);
    els.btnStart.disabled = false;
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
          alert(result.message || 'Falha ao retomar');
          setPauseButtonUI(true);
        }
      } else {
        els.btnPauseLabel.textContent = 'Pausando…';
        const result = await window.api.pauseRecording();
        if (result.success) {
          setActiveState(true, { ...result, isPaused: true });
        } else {
          alert(result.message || 'Falha ao pausar');
          setPauseButtonUI(false);
        }
      }
    } catch (err) {
      alert(err.message || String(err));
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
      ? 'A encerrar — o áudio será sincronizado a seguir…'
      : 'A encerrar e a guardar…',
    needsAudioSync: usesObsAudio(sessionAudioSource),
  });

  const result = await window.api.stopRecording();

  if (result.success) {
    applyStopResult(result);
  } else {
    alert(result.message);
    isFinalizing = false;
    if (isActive) {
      setActiveState(true, { isPaused, elapsedMs: getDisplayElapsedMs(), videoPath: els.filePath?.textContent });
    } else {
      setActiveState(false);
    }
  }

  els.btnStop.disabled = false;
  if (els.btnPause) els.btnPause.disabled = false;
  els.btnStop.innerHTML = STOP_BTN_HTML;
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
  alert('Erro: ' + msg);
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

if (els.btnCopyServerQr) {
  els.btnCopyServerQr.addEventListener('click', async () => {
    const url = els.transferServerQrUrl?.textContent || remoteServerUrl;
    if (!url || url === '—') return;
    try {
      await navigator.clipboard.writeText(url);
      els.btnCopyServerQr.textContent = 'Copiado!';
      setTimeout(() => { els.btnCopyServerQr.textContent = 'Copiar link'; }, 1500);
    } catch (_) {
      els.btnCopyServerQr.textContent = 'Falhou';
    }
  });
}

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
    await window.api.installUpdate();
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

function syncServerQr() {
  const url = remoteServerUrl
    || mediaServerInfo?.mobileUrl
    || mediaServerInfo?.mobileFilesUrl
    || null;
  if (els.transferServerQr) {
    if (!url) {
      els.transferServerQr.hidden = true;
    } else {
      els.transferServerQr.hidden = false;
      if (els.transferServerQrUrl) els.transferServerQrUrl.textContent = url;
      if (els.transferServerQrImg) els.transferServerQrImg.src = qrCodeUrl(url, 160);
    }
  }
  if (els.btnOpenMediaServer) {
    const canOpen = !!(url || mediaServerInfo?.browseUrl);
    els.btnOpenMediaServer.hidden = filesSource !== 'pc' || !canOpen;
  }
}

function showRemoteInfo(info) {
  const url = info?.primaryUrl || (info?.urls && info.urls[0]);
  if (!url) {
    remoteServerUrl = null;
    els.remoteUrl.textContent = 'Servidor remoto indisponível';
    els.remoteQr.removeAttribute('src');
    syncServerQr();
    return;
  }
  remoteServerUrl = url;
  els.remoteUrl.textContent = url;
  els.remoteQr.src = qrCodeUrl(url, 160);
  syncServerQr();
}

window.api.getStatus().then((status) => {
  if (status.recordDir) els.recordDir.value = status.recordDir;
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
const DOWNLOAD_ALIASES = ['/sdcard/Download', '/storage/emulated/0/Download'];
let transferRoots = [
  { id: 'download', label: 'Download', path: DOWNLOAD_ROOT, aliases: DOWNLOAD_ALIASES },
];
let transferRootId = 'download';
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
  folders: '▸',
  images: '▣',
  videos: '▶',
  audio: '♫',
  docs: '▤',
  other: '·',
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
  if (filesSource === 'pc') {
    if (transferSelected) {
      const kind = transferSelected.isDir
        ? 'Pasta'
        : (TRANSFER_CAT_LABELS[transferSelected.category] || 'Arquivo');
      return `${kind}: ${transferSelected.name} · preview via servidor local`;
    }
    return mediaServerInfo?.browseUrl
      ? `PC · preview local · Servidor: ${mediaServerInfo.browseUrl}`
      : 'PC · escolha uma pasta raiz para ver mídia do computador';
  }
  if (transferSelected) {
    const kind = transferSelected.isDir
      ? 'Pasta'
      : (TRANSFER_CAT_LABELS[transferSelected.category] || 'Arquivo');
    return `${kind}: ${transferSelected.name} · duplo clique abre ou baixa`;
  }
  return 'Envio vai para a pasta aberta · Baixar usa o item seleccionado';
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
  if (els.btnOpenMediaServer) {
    els.btnOpenMediaServer.hidden = filesSource !== 'pc'
      || !(remoteServerUrl || mediaServerInfo?.browseUrl || mediaServerInfo?.mobileUrl);
  }
  syncServerQr();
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
    <button class="btn-ghost is-active" type="button" data-root="download" aria-pressed="true">Download</button>
    <button class="btn-ghost" type="button" data-root="sd" aria-pressed="false" disabled title="Sem cartão SD detectado">Cartão SD</button>
  `;
  els.transferRoots.querySelectorAll('[data-root]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTransferRoot(btn.getAttribute('data-root') || 'download');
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

async function switchFilesSource(next) {
  if (transferBusy) return;
  if (next !== 'phone' && next !== 'pc') return;
  if (filesSource === next) return;
  filesSource = next;
  transferSelected = null;
  transferEntries = [];
  transferCategory = 'all';
  clearTransferPreview();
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
    if (els.transferDevice) {
      els.transferDevice.textContent = mediaServerInfo?.browseUrl
        ? `servidor :${mediaServerInfo.port || 8788}`
        : 'PC local';
    }
  } else {
    rebuildPhoneRootButtons();
    const root = getActiveTransferRoot();
    if (els.transferPath) els.transferPath.value = root?.path || DOWNLOAD_ROOT;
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
    ? 'A cancelar…'
    : (payload.label
      || (payload.name
        ? `${payload.phase === 'pull' ? 'A baixar' : 'A enviar'}: ${payload.name}`
        : 'A transferir…'));
  const canCancel = !canceling && status === 'running' && percent < 100 && payload.canCancel !== false;
  const etaText = canceling
    ? 'A interromper a transferência'
    : (status === 'done' ? '' : (payload.etaLabel || ''));

  root.classList.add('is-visible');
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
    els.btnTransferCancel.textContent = canceling ? 'A cancelar…' : 'Cancelar';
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
    label: 'A cancelar…',
  });
  setTransferHint('A cancelar transferência…', 'warn');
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
    // sincroniza root activo se o caminho pertence a outro volume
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
    let disabled = !!transferBusy;
    let title = '';
    if (key === 'download') {
      active = transferRootId === 'download';
    } else if (key === 'sd') {
      if (!hasSd) disabled = true;
      active = String(transferRootId).startsWith('sd');
      title = hasSd ? 'Cartão SD removível' : 'Sem cartão SD detectado';
    }
    btn.disabled = disabled;
    btn.classList.toggle('is-active', active && !disabled);
    btn.setAttribute('aria-pressed', active && !disabled ? 'true' : 'false');
    if (title) btn.title = title;
  });
}

function syncTransferNav() {
  if (filesSource === 'pc') {
    const path = normalizeLocalPath(els.transferPath?.value || pcCurrentPath || getActivePcRoot()?.path || '');
    if (els.transferPath) els.transferPath.value = path;
    pcCurrentPath = path;
    if (els.transferCrumb) els.transferCrumb.textContent = pcBreadcrumb(path);
    if (els.btnTransferUp) els.btnTransferUp.disabled = !!transferBusy || isPcRootPath(path);
    syncTransferRootButtons();
    return;
  }
  const path = clampToFilesRoot(els.transferPath?.value || DOWNLOAD_ROOT);
  if (els.transferPath) els.transferPath.value = path;
  if (els.transferCrumb) els.transferCrumb.textContent = filesBreadcrumb(path);
  if (els.btnTransferUp) els.btnTransferUp.disabled = !!transferBusy || isFilesRoot(path);
  syncTransferRootButtons();
}

function updateTransferActions(options = {}) {
  const skipHint = !!options.skipHint;
  const pcMode = filesSource === 'pc';
  if (els.btnTransferPushFiles) {
    els.btnTransferPushFiles.disabled = !!transferBusy || pcMode;
    els.btnTransferPushFiles.textContent = 'Enviar arquivos';
    els.btnTransferPushFiles.title = pcMode
      ? 'Disponível na aba Celular'
      : 'Envia ficheiros do PC para a pasta aberta no telemóvel';
  }
  if (els.btnTransferPushFolder) {
    els.btnTransferPushFolder.disabled = !!transferBusy || pcMode;
    els.btnTransferPushFolder.textContent = 'Enviar pasta';
    els.btnTransferPushFolder.title = pcMode
      ? 'Disponível na aba Celular'
      : 'Envia uma pasta (com subpastas) para a pasta aberta';
  }
  if (els.btnTransferPull) {
    if (pcMode) {
      const canOpen = !transferBusy && !!transferSelected;
      els.btnTransferPull.disabled = !canOpen;
      els.btnTransferPull.textContent = 'Abrir';
      els.btnTransferPull.title = canOpen
        ? 'Abre o item no Explorador do Windows'
        : 'Seleccione um item para abrir no PC';
    } else {
      const canPull = !transferBusy && !!transferSelected;
      els.btnTransferPull.disabled = !canPull;
      els.btnTransferPull.textContent = transferSelected?.isDir ? 'Baixar pasta' : 'Baixar';
      els.btnTransferPull.title = canPull
        ? (transferSelected?.isDir
          ? 'Baixa a pasta seleccionada para o PC'
          : 'Baixa o ficheiro seleccionado para o PC')
        : 'Seleccione um item na lista para baixar';
    }
  }
  if (skipHint || transferBusy) return;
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
  if (els.transferCats) {
    els.transferCats.querySelectorAll('button').forEach((btn) => {
      btn.disabled = !!busy;
    });
  }
  if (els.transferPanel) {
    els.transferPanel.classList.toggle('is-busy', !!busy);
  }
  syncTransferNav();
  updateTransferActions({ skipHint: true });
  if (label) setTransferHint(label, tone);
  if (!busy) hideTransferProgress();
}

async function refreshTransferRoots() {
  if (!window.api.transferRoots) return;
  try {
    const result = await window.api.transferRoots();
    if (!result?.success || !Array.isArray(result.roots)) return;
    const download = result.roots.find((r) => r.id === 'download') || {
      id: 'download',
      label: 'Download',
      path: DOWNLOAD_ROOT,
      aliases: DOWNLOAD_ALIASES,
    };
    const sd = result.roots.filter((r) => String(r.id).startsWith('sd'));
    transferRoots = [download, ...sd];
    if (!transferRoots.some((r) => r.id === transferRootId)) {
      transferRootId = 'download';
    }
    syncTransferRootButtons();
  } catch {
    // mantém roots em cache
  }
}

async function switchTransferRoot(rootKey) {
  if (transferBusy) return;
  let next = null;
  if (rootKey === 'download') {
    next = transferRoots.find((r) => r.id === 'download');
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

function syncTransferCatButtons(counts = null) {
  if (!els.transferCats) return;
  const tallies = counts || countByCategory(
    transferEntries.map((entry) => ({ ...entry, category: categorizeEntry(entry) }))
  );
  els.transferCats.querySelectorAll('[data-cat]').forEach((btn) => {
    const cat = btn.getAttribute('data-cat') || 'all';
    btn.classList.toggle('is-active', cat === transferCategory);
    const base = btn.dataset.label || btn.textContent.split('·')[0].trim();
    btn.dataset.label = base;
    if (cat === 'all') {
      const total = transferEntries.length;
      btn.textContent = total ? `${base} · ${total}` : base;
    } else {
      const n = tallies[cat] || 0;
      btn.textContent = n ? `${base} · ${n}` : base;
    }
  });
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

function clearTransferPreview(message = 'Nenhum item selecionado', info = 'Clique na lista para pré-visualizar') {
  stopPreviewMedia();
  if (els.transferPreview) els.transferPreview.classList.add('transfer-preview-empty');
  if (els.transferPreviewFrame) els.transferPreviewFrame.classList.remove('has-image');
  if (els.transferPreviewImg) {
    els.transferPreviewImg.removeAttribute('src');
    els.transferPreviewImg.alt = '';
  }
  if (els.transferPreviewIcon) els.transferPreviewIcon.textContent = '▣';
  if (els.transferPreviewName) els.transferPreviewName.textContent = message;
  if (els.transferPreviewInfo) els.transferPreviewInfo.textContent = info;
}

async function showTransferPreview(entry, remotePath) {
  if (!els.transferPreview) return;
  const token = ++transferPreviewToken;
  const cat = categorizeEntry(entry);
  const kindLabel = entry.isDir ? 'Pasta' : (TRANSFER_CAT_LABELS[cat] || 'Arquivo');
  const size = formatSize(entry.size);
  const where = filesSource === 'pc'
    ? pcBreadcrumb(remotePath)
    : filesBreadcrumb(remotePath);
  const previewApi = filesSource === 'pc'
    ? window.api.pcPreview
    : window.api.transferPreview;

  stopPreviewMedia();
  els.transferPreview.classList.remove('transfer-preview-empty');
  if (els.transferPreviewName) els.transferPreviewName.textContent = entry.name;
  if (els.transferPreviewInfo) {
    els.transferPreviewInfo.textContent = [kindLabel, size, where].filter(Boolean).join(' · ');
  }
  if (els.transferPreviewIcon) els.transferPreviewIcon.textContent = transferIconFor(entry);
  if (els.transferPreviewFrame) els.transferPreviewFrame.classList.remove('has-image');
  if (els.transferPreviewImg) {
    els.transferPreviewImg.removeAttribute('src');
    els.transferPreviewImg.alt = entry.name;
  }

  if (entry.isDir || !isPreviewableEntry(entry) || !previewApi) {
    if (!entry.isDir && !isPreviewableEntry(entry) && els.transferPreviewInfo) {
      els.transferPreviewInfo.textContent = [
        kindLabel,
        size,
        filesSource === 'pc' ? 'Preview indisponível' : 'Preview indisponível — use Baixar',
      ].filter(Boolean).join(' · ');
    }
    return;
  }

  if (els.transferPreviewInfo) {
    els.transferPreviewInfo.textContent = [kindLabel, size, 'carregando preview…'].filter(Boolean).join(' · ');
  }
  try {
    const result = filesSource === 'pc'
      ? await previewApi({ localPath: remotePath, path: remotePath, size: entry.size })
      : await previewApi({ remotePath, size: entry.size });
    if (token !== transferPreviewToken) return;

    if (!result?.success) {
      if (els.transferPreviewInfo) {
        els.transferPreviewInfo.textContent = [
          kindLabel,
          size,
          result?.message || 'Preview indisponível',
        ].filter(Boolean).join(' · ');
      }
      return;
    }

    const infoBits = [kindLabel, formatSize(result.size || entry.size), where];
    if (result.kind === 'image' && result.dataUrl && els.transferPreviewImg) {
      els.transferPreviewImg.src = result.dataUrl;
      els.transferPreviewImg.alt = entry.name;
      if (els.transferPreviewFrame) els.transferPreviewFrame.classList.add('has-image');
    } else if (result.kind === 'audio' && result.mediaUrl && els.transferPreviewAudio) {
      openPreviewMedia('audio');
      els.transferPreviewAudio.src = result.mediaUrl;
    } else if (result.kind === 'video' && result.mediaUrl && els.transferPreviewVideo) {
      openPreviewMedia('video');
      els.transferPreviewVideo.src = result.mediaUrl;
      els.transferPreviewVideo.onerror = () => {
        if (token !== transferPreviewToken) return;
        if (els.transferPreviewInfo) {
          els.transferPreviewInfo.textContent = [
            kindLabel,
            size,
            'codec não suportado',
          ].filter(Boolean).join(' · ');
        }
      };
    } else if (result.kind === 'pdf' && result.mediaUrl && els.transferPreviewPdf) {
      openPreviewMedia('pdf');
      els.transferPreviewPdf.src = result.mediaUrl;
    } else if (result.kind === 'text' && typeof result.text === 'string' && els.transferPreviewText) {
      openPreviewMedia('text');
      els.transferPreviewText.textContent = result.text;
      if (result.truncated) infoBits.push('texto truncado');
    } else if (els.transferPreviewInfo) {
      els.transferPreviewInfo.textContent = [kindLabel, size, 'Preview indisponível']
        .filter(Boolean)
        .join(' · ');
      return;
    }

    if (els.transferPreviewInfo) {
      els.transferPreviewInfo.textContent = infoBits.filter(Boolean).join(' · ');
    }
  } catch (err) {
    if (token !== transferPreviewToken) return;
    if (els.transferPreviewInfo) {
      els.transferPreviewInfo.textContent = [kindLabel, size, err?.message || 'Falha no preview']
        .filter(Boolean)
        .join(' · ');
    }
  }
}

function selectTransferEntry(entry, currentPath) {
  if (!els.transferList) return;
  const fullPath = entryFullPath(entry, currentPath);
  els.transferList.querySelectorAll('li[data-name]').forEach((n) => {
    const selected = n.dataset.name === entry.name;
    n.classList.toggle('is-selected', selected);
    n.setAttribute('aria-selected', selected ? 'true' : 'false');
  });
  transferSelected = {
    name: entry.name,
    isDir: !!entry.isDir,
    path: fullPath,
    category: categorizeEntry(entry),
    size: entry.size,
  };
  updateTransferActions();
  showTransferPreview(entry, fullPath);
}

function openTransferFolder(entry, currentPath) {
  if (!entry?.isDir) return;
  const next = entryFullPath(entry, currentPath);
  els.transferPath.value = next;
  if (filesSource === 'pc') pcCurrentPath = next;
  refreshTransferList();
}

function appendTransferEntry(entry, currentPath) {
  const li = document.createElement('li');
  const cat = categorizeEntry(entry);
  const fullPath = entryFullPath(entry, currentPath);
  li.className = entry.isDir ? 'is-dir' : `is-file is-${cat}`;
  li.dataset.name = entry.name;
  li.dataset.dir = entry.isDir ? '1' : '0';
  li.dataset.cat = cat;
  li.setAttribute('role', 'option');
  li.setAttribute('aria-selected', 'false');
  li.title = entry.isDir
    ? `${entry.name} · pasta`
    : `${entry.name} · ${TRANSFER_CAT_LABELS[cat] || 'Outros'}`;
  li.innerHTML = `
    <span class="xfer-icon" aria-hidden="true">${transferIconFor(entry)}</span>
    <span class="xfer-name"></span>
    <span class="xfer-meta"></span>
  `;
  li.querySelector('.xfer-name').textContent = entry.name;
  const metaParts = [];
  if (entry.isDir) metaParts.push('pasta');
  else {
    metaParts.push(TRANSFER_CAT_LABELS[cat] || 'Outros');
    const size = formatSize(entry.size);
    if (size) metaParts.push(size);
  }
  li.querySelector('.xfer-meta').textContent = metaParts.join(' · ');

  li.addEventListener('click', () => {
    selectTransferEntry(entry, currentPath);
  });
  li.addEventListener('dblclick', (e) => {
    e.preventDefault();
    if (entry.isDir) openTransferFolder(entry, currentPath);
    else if (filesSource === 'pc') {
      selectTransferEntry(entry, currentPath);
      openSelectedPcItem();
    } else {
      selectTransferEntry(entry, currentPath);
      pullFromDevice();
    }
  });

  if (transferSelected?.path === fullPath) {
    li.classList.add('is-selected');
    li.setAttribute('aria-selected', 'true');
  }

  els.transferList.appendChild(li);
}

function renderTransferList(entries = [], currentPath) {
  if (!els.transferList) return;
  const previousSelectedPath = transferSelected?.path || null;
  transferEntries = Array.isArray(entries) ? entries : [];
  transferCurrentPath = currentPath || transferCurrentPath;
  syncTransferNav();

  const enriched = transferEntries.map((entry) => ({
    ...entry,
    category: categorizeEntry(entry),
  }));
  const counts = countByCategory(enriched);
  syncTransferCatButtons(counts);

  const visible = transferCategory === 'all'
    ? enriched
    : enriched.filter((entry) => entry.category === transferCategory);

  if (!transferEntries.length) {
    transferSelected = null;
    clearTransferPreview();
    els.transferList.innerHTML = '<li class="transfer-empty">Pasta vazia.</li>';
    updateTransferActions();
    return;
  }
  if (!visible.length) {
    transferSelected = null;
    clearTransferPreview(
      'Nada neste filtro',
      `Troque o filtro (${TRANSFER_CAT_LABELS[transferCategory] || transferCategory})`,
    );
    els.transferList.innerHTML = `<li class="transfer-empty">Nada em ${TRANSFER_CAT_LABELS[transferCategory] || transferCategory} nesta pasta.</li>`;
    updateTransferActions({ skipHint: true });
    setTransferHint('Troque o filtro ou abra outra pasta.');
    return;
  }

  els.transferList.innerHTML = '';
  // Restaura seleção se o item ainda existe
  if (previousSelectedPath) {
    const stillThere = enriched.find((e) => entryFullPath(e, transferCurrentPath) === previousSelectedPath);
    transferSelected = stillThere
      ? {
        name: stillThere.name,
        isDir: !!stillThere.isDir,
        path: previousSelectedPath,
        category: stillThere.category,
        size: stillThere.size,
      }
      : null;
    if (stillThere) showTransferPreview(stillThere, previousSelectedPath);
    else clearTransferPreview();
  } else {
    transferSelected = null;
    clearTransferPreview();
  }

  if (transferCategory === 'all') {
    TRANSFER_CAT_ORDER.forEach((cat) => {
      const group = visible.filter((entry) => entry.category === cat);
      if (!group.length) return;
      const header = document.createElement('li');
      header.className = 'xfer-section';
      header.setAttribute('role', 'presentation');
      header.textContent = `${TRANSFER_CAT_LABELS[cat]} · ${group.length}`;
      els.transferList.appendChild(header);
      group.forEach((entry) => appendTransferEntry(entry, transferCurrentPath));
    });
  } else {
    visible.forEach((entry) => appendTransferEntry(entry, transferCurrentPath));
  }

  updateTransferActions();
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
        els.transferList.innerHTML = '<li class="transfer-empty">API PC indisponível. Reinicie a app.</li>';
        setTransferHint('Reinicie a app para activar o browser de mídia PC.', 'error');
        return;
      }
      const result = await window.api.pcList({ path: pathValue });
      if (result?.mediaServer) mediaServerInfo = result.mediaServer;
      syncFilesSourceButtons();
      if (!result?.success) {
        els.transferDevice.textContent = 'PC';
        transferEntries = [];
        transferSelected = null;
        clearTransferPreview('Pasta indisponível', result?.message || 'Não foi possível listar');
        els.transferList.innerHTML = `<li class="transfer-empty">${result?.message || 'Falha ao listar.'}</li>`;
        syncTransferNav();
        updateTransferActions({ skipHint: true });
        setTransferHint(result?.message || 'Falha ao listar pasta do PC.');
        return;
      }
      // sincroniza root activo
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
      els.transferDevice.textContent = 'Sem dispositivo';
      transferEntries = [];
      transferSelected = null;
      clearTransferPreview('Sem dispositivo', result?.message || 'Conecte o celular via USB');
      els.transferList.innerHTML = `<li class="transfer-empty">${result?.message || 'Falha ao listar.'}</li>`;
      syncTransferNav();
      updateTransferActions({ skipHint: true });
      setTransferHint(result?.message || 'Conecte o celular via USB com depuração USB.');
      return;
    }
    els.transferPath.value = clampToFilesRoot(result.path);
    els.transferDevice.textContent = result.serial || 'conectado';
    renderTransferList(result.entries || [], els.transferPath.value);
  } catch (err) {
    setTransferHint(err?.message || 'Erro ao listar pasta.');
  } finally {
    setTransferBusy(false);
    if (restoreBusy && options.keepBusyLabel) {
      setTransferHint(options.keepBusyLabel);
    }
  }
}

async function pushToDevice(kind = 'files') {
  if (filesSource === 'pc') {
    setTransferHint('Troque para a aba Celular para enviar ficheiros.', 'warn');
    return;
  }
  if (transferBusy) return;
  const isFolder = kind === 'folder';
  const destPath = clampToFilesRoot(els.transferPath.value.trim() || DOWNLOAD_ROOT);
  setTransferBusy(true, isFolder ? 'Escolha a pasta no PC…' : 'Escolha os ficheiros no PC…');
  try {
    const picker = isFolder
      ? window.api.transferChooseFolder
      : window.api.transferChooseFiles;
    if (!picker) {
      setTransferHint('Envio indisponível. Reinicie a app.', 'error');
      return;
    }
    const picked = await picker();
    if (!picked?.success) {
      setTransferHint('Seleção cancelada — nada foi enviado.');
      return;
    }
    const total = picked.files.length;
    const firstName = String(picked.files[0] || '').split(/[\\/]/).pop() || 'arquivo';
    setTransferProgress({
      active: true,
      status: 'running',
      phase: 'push',
      indeterminate: true,
      percent: 0,
      current: 1,
      total,
      name: firstName,
      canCancel: true,
      label: isFolder
        ? `A enviar pasta: ${firstName}`
        : (total > 1 ? `A enviar ${total} ficheiros…` : `A enviar: ${firstName}`),
    });
    setTransferHint(`Destino no telemóvel: ${filesBreadcrumb(destPath)}`);
    const result = await window.api.transferPush({
      remoteDir: destPath,
      files: picked.files,
    });
    const msg = result?.message || (result?.success ? 'Enviado.' : 'Falha no envio.');
    if (result?.canceled) {
      setTransferHint(msg || 'Transferência cancelada.', 'warn');
      return;
    }
    if (result?.success) {
      setTransferBusy(false);
      await refreshTransferList({ force: true });
      setTransferHint(msg, 'ok');
      return;
    }
    setTransferHint(msg, 'error');
  } catch (err) {
    setTransferHint(err?.message || 'Falha no envio.', 'error');
  } finally {
    transferCanceling = false;
    setTransferBusy(false);
  }
}

async function openSelectedPcItem() {
  if (!transferSelected?.path || !window.api.openPath) {
    setTransferHint('Não foi possível abrir o item.', 'warn');
    return;
  }
  try {
    await window.api.openPath(transferSelected.path);
    setTransferHint(`Aberto: ${transferSelected.name}`, 'ok');
  } catch (err) {
    setTransferHint(err?.message || 'Falha ao abrir.', 'error');
  }
}

async function pullFromDevice() {
  if (filesSource === 'pc') {
    await openSelectedPcItem();
    return;
  }
  if (transferBusy) return;
  if (!transferSelected) {
    setTransferHint('Seleccione um item na lista para baixar.', 'warn');
    return;
  }
  const itemName = transferSelected.name;
  const isDir = !!transferSelected.isDir;
  setTransferBusy(true, 'Escolha a pasta de destino no PC…');
  try {
    const dest = await window.api.transferChooseSaveDir();
    if (!dest?.success) {
      setTransferHint('Seleção cancelada — nada foi baixado.');
      return;
    }
    setTransferProgress({
      active: true,
      status: 'running',
      phase: 'pull',
      indeterminate: true,
      percent: 0,
      name: itemName,
      canCancel: true,
      label: isDir ? `A baixar pasta: ${itemName}` : `A baixar: ${itemName}`,
    });
    setTransferHint(`A guardar no PC: ${dest.dir}`);
    const result = await window.api.transferPull({
      remotePath: transferSelected.path,
      localDir: dest.dir,
    });
    if (result?.canceled) {
      setTransferHint(result.message || 'Transferência cancelada.', 'warn');
    } else if (result?.success) {
      setTransferHint(result.message || `Baixado → ${dest.dir}`, 'ok');
      if (window.api.openPath) {
        await window.api.openPath(dest.dir);
      }
    } else {
      setTransferHint(result?.message || 'Falha no download.', 'error');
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
if (els.btnTransferUp) {
  els.btnTransferUp.addEventListener('click', () => {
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
      els.transferPath.value = parent;
      pcCurrentPath = parent;
      refreshTransferList();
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
    els.transferPath.value = clampToFilesRoot(parent);
    refreshTransferList();
  });
}
if (els.transferSource) {
  els.transferSource.querySelectorAll('[data-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchFilesSource(btn.getAttribute('data-source') || 'phone');
    });
  });
}
if (els.btnOpenMediaServer) {
  els.btnOpenMediaServer.addEventListener('click', async () => {
    const url = remoteServerUrl || mediaServerInfo?.mobileUrl || mediaServerInfo?.browseUrl;
    if (url && window.api.openExternal) {
      try {
        await window.api.openExternal(url);
        setTransferHint(`Servidor: ${url}`, 'ok');
        return;
      } catch (_) { /* fallback */ }
    }
    if (!window.api.openMediaServer) return;
    try {
      const result = await window.api.openMediaServer();
      if (result?.success) {
        setTransferHint(`Servidor aberto: ${result.url}`, 'ok');
      } else {
        setTransferHint(result?.message || 'Servidor de mídia indisponível.', 'error');
      }
    } catch (err) {
      setTransferHint(err?.message || 'Falha ao abrir servidor.', 'error');
    }
  });
}
if (els.transferRoots) {
  els.transferRoots.querySelectorAll('[data-root]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTransferRoot(btn.getAttribute('data-root') || 'download');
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
if (els.transferCats) {
  els.transferCats.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (transferBusy) return;
      transferCategory = btn.getAttribute('data-cat') || 'all';
      syncTransferCatButtons();
      renderTransferList(transferEntries, transferCurrentPath);
    });
  });
}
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
    // Hint mostra destino/contexto; a barra mostra o ficheiro actual.
    if (data.etaLabel && !transferCanceling) {
      // mantém o hint de destino; ETA fica na barra
    }
  });
}

syncFilesSourceButtons();
syncTransferNav();
updateTransferActions();

// Auto-refresh leve ao abrir
setTimeout(() => {
  if (window.api.getMediaServerInfo) {
    window.api.getMediaServerInfo().then((info) => {
      if (info?.url || info?.browseUrl || info?.mobileUrl) mediaServerInfo = info;
      if (info?.mobileUrl) remoteServerUrl = info.mobileUrl;
      syncServerQr();
      syncFilesSourceButtons();
    }).catch(() => {});
  }
  if (window.api.transferList) refreshTransferList();
}, 1200);
