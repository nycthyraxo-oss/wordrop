// sound.js — synthesized WebAudio blips only. No audio files, no network.
// The context is created lazily on the first user gesture (browser policy).
let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// One short oscillator blip with a fast decay envelope.
function blip(freq, durMs, type = 'sine', gain = 0.12, whenMs = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + whenMs / 1000;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + durMs / 1000 + 0.05);
}

export const sfx = {
  // Warm the context on a gesture so later sounds play instantly.
  unlock() {
    audio();
  },
  click() {
    blip(660, 60, 'triangle', 0.08);
  },
  select() {
    blip(880, 70, 'sine', 0.1);
  },
  deselect() {
    blip(520, 60, 'sine', 0.07);
  },
  move() {
    blip(440, 40, 'sine', 0.05);
  },
  land() {
    blip(180, 90, 'triangle', 0.12);
    blip(90, 120, 'sine', 0.1);
  },
  good(wordLen) {
    // Rising arpeggio; longer words climb higher.
    const notes = [523, 659, 784, 1047];
    notes.slice(0, Math.min(4, 2 + Math.floor(wordLen / 2))).forEach((n, i) => {
      blip(n, 140, 'triangle', 0.12, i * 70);
    });
  },
  bad() {
    blip(160, 160, 'sawtooth', 0.07);
    blip(120, 200, 'sawtooth', 0.06, 60);
  },
  levelUp() {
    [523, 659, 784, 1047, 1319].forEach((n, i) => blip(n, 160, 'triangle', 0.12, i * 80));
  },
  gameOver() {
    [392, 330, 262, 196].forEach((n, i) => blip(n, 240, 'triangle', 0.11, i * 140));
  },
};
