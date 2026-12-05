// audio.js — one job: tiny synthesized sounds (WebAudio oscillators,
// no audio files, no network). Silent until the first user gesture.
let ctx = null;

function ensure() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensure();
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

export function sfxScan() {
  tone(880, 0.18, 'sine', 0.06, 1320);
}

export function sfxDiscover() {
  tone(523, 0.16, 'triangle', 0.09);
  setTimeout(() => tone(784, 0.22, 'triangle', 0.09), 110);
  setTimeout(() => tone(1046, 0.3, 'triangle', 0.08), 230);
}

export function sfxMine() {
  tone(220, 0.1, 'square', 0.05, 110);
}

export function sfxDock() {
  tone(330, 0.12, 'sine', 0.07);
  setTimeout(() => tone(440, 0.18, 'sine', 0.07), 120);
}

export function sfxClick() {
  tone(1200, 0.05, 'sine', 0.04);
}
