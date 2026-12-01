// All sound is synthesised with WebAudio — short oscillator blips and a
// filtered noise burst — so the game ships no audio files and makes no
// network request. Sound starts only after the first key press or click
// (browsers block audio before a gesture); if audio is unavailable the game
// plays silently and nothing throws.

let context = null;
let master = null;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

/** Call from any user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** One short tone: frequency slides from `from` to `to` over `seconds`. */
function blip(from, to, seconds, type, when = 0) {
  const ctx = ensureContext();
  if (!ctx || !master) return;
  try {
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), start + seconds);
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

/** A burst of filtered noise, for explosions and star hits. */
function noise(seconds, frequency) {
  const ctx = ensureContext();
  if (!ctx || !master) return;
  try {
    const start = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  } catch {
    // See blip.
  }
}

export const sfx = {
  shoot() {
    blip(920, 340, 0.07, 'square');
  },
  pop(combo) {
    // Higher combo, higher chirp: the sound tells you the streak is growing.
    const base = 520 + Math.min(combo, 12) * 45;
    blip(base, base * 1.6, 0.09, 'triangle');
  },
  closeSave() {
    blip(660, 1320, 0.16, 'sine');
    blip(990, 1980, 0.16, 'sine', 0.07);
  },
  starHit() {
    noise(0.5, 420);
    blip(160, 38, 0.5, 'sawtooth');
  },
  waveClear() {
    blip(523, 523, 0.1, 'sine');
    blip(659, 659, 0.1, 'sine', 0.09);
    blip(784, 784, 0.16, 'sine', 0.18);
  },
  gameOver() {
    blip(392, 392, 0.22, 'triangle');
    blip(311, 311, 0.22, 'triangle', 0.2);
    blip(233, 116, 0.5, 'triangle', 0.4);
  },
};
