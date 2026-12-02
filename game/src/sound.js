// Small forged sounds, made with WebAudio alone — no audio files, no network.
// A soft hammer tap for a forged word, a dull thunk for a miss, a chime for a quota.
let context = null;

function audio() {
  if (!context) {
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, when, length, type, gain) {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime + when);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + length);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(ctx.currentTime + when);
  osc.stop(ctx.currentTime + when + length + 0.02);
}

export const sound = {
  forge() {
    tone(660, 0, 0.12, 'triangle', 0.09);
    tone(990, 0.06, 0.16, 'triangle', 0.07);
  },
  miss() {
    tone(160, 0, 0.18, 'square', 0.05);
  },
  coin() {
    tone(1180, 0, 0.08, 'sine', 0.06);
    tone(1560, 0.07, 0.12, 'sine', 0.05);
  },
  quota() {
    tone(523, 0, 0.14, 'triangle', 0.09);
    tone(659, 0.12, 0.14, 'triangle', 0.09);
    tone(784, 0.24, 0.22, 'triangle', 0.09);
  },
  click() {
    tone(440, 0, 0.05, 'square', 0.04);
  },
};
