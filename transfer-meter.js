/**
 * Progresso real de um download do celular.
 * O adb só escreve "[ 45%]" num terminal; lido por outro programa, ele fica mudo até o fim.
 * Por isso medimos quantos bytes já chegaram ao disco contra o total informado pelo celular.
 */
const fs = require('fs');
const path = require('path');

const SPEED_WINDOW_MS = 10000;
const MIN_SAMPLE_MS = 2000;
/** O relógio de alguns discos (FAT) anda de 2 em 2 segundos. */
const MTIME_SLACK_MS = 2000;

function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;
  if (n >= 1024 ** 2) return `${Math.round(n / 1024 ** 2)} MB`;
  return `${Math.ceil(n / 1024)} KB`;
}

/** Velocidade pela janela recente, para o tempo acompanhar mudanças de cabo ou Wi-Fi. */
function createTransferMeter(totalBytes, now = Date.now) {
  const total = Math.max(0, Number(totalBytes) || 0);
  const samples = [{ at: now(), bytes: 0 }];
  return {
    total,
    update(rawBytes) {
      const at = now();
      const bytes = Math.min(total, Math.max(samples[samples.length - 1].bytes, rawBytes));
      samples.push({ at, bytes });
      while (samples.length > 2 && at - samples[1].at >= SPEED_WINDOW_MS) samples.shift();
      const elapsed = at - samples[0].at;
      const speed = elapsed >= MIN_SAMPLE_MS ? (bytes - samples[0].bytes) / (elapsed / 1000) : 0;
      return {
        bytes,
        percent: total ? Math.min(99, Math.floor((bytes / total) * 100)) : 0,
        speed,
        etaSec: speed > 0 ? (total - bytes) / speed : null,
        measuring: elapsed < MIN_SAMPLE_MS,
      };
    },
  };
}

/** Linhas "tamanho|caminho" do celular → arquivos agrupados pelo item pedido. */
function parseRemoteSizes(stdout, remotePaths) {
  const byItem = new Map(remotePaths.map((p) => [p, []]));
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const match = /^(\d+)\|(\/.*)$/.exec(line);
    if (!match) continue;
    const item = remotePaths.find((p) => match[2] === p || match[2].startsWith(`${p}/`));
    if (item) byItem.get(item).push({ size: Number(match[1]), rel: match[2].slice(item.length + 1) });
  }
  return byItem;
}

/**
 * Soma o que já chegou de um item. Arquivos antigos de mesmo nome não contam: só vale o
 * que foi gravado depois do início. Os que já terminaram não são consultados de novo.
 */
function createArrivalCounter(files, localBase, startedAt) {
  let pending = files;
  let finished = 0;
  return async () => {
    let partial = 0;
    const still = [];
    await Promise.all(pending.map(async (file) => {
      const target = file.rel ? path.join(localBase, ...file.rel.split('/')) : localBase;
      let stat = null;
      try { stat = await fs.promises.stat(target); } catch (_) { /* ainda não chegou */ }
      const size = stat && stat.mtimeMs >= startedAt - MTIME_SLACK_MS ? stat.size : 0;
      if (size >= file.size && stat) finished += Math.min(size, file.size);
      else { partial += size; still.push(file); }
    }));
    pending = still;
    return finished + partial;
  };
}

module.exports = { createTransferMeter, createArrivalCounter, parseRemoteSizes, formatBytes };
