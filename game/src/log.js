// log.js — one job: the discovery log. Every find lands here with
// its mission time, newest first, capped so the panel stays readable.
export function createLog() {
  return { entries: [] };
}

export function addLog(log, kind, text, clock) {
  log.entries.unshift({ kind, text, clock });
  if (log.entries.length > 24) log.entries.length = 24;
}

export function logKindLabel(kind) {
  return { scan: 'SCAN', mine: 'MINE', dock: 'DOCK', info: 'LOG', win: 'GOAL' }[kind] || 'LOG';
}
