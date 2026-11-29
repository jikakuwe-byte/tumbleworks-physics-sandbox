// Tiny WebAudio sound effects, all synthesized — no audio files. Every
// call is guarded: in a screenshot run there is no user gesture yet, so the
// context may be suspended, and the game must still run silently.

let ctx = null;
let muted = false;
let lastThock = 0;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freqFrom, freqTo, seconds, type, gain) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), ac.currentTime + seconds);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  } catch {
    // Sound is garnish; never let it break the game.
  }
}

function noiseBurst(seconds, gain, lowFreq) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  } catch {
    // Sound is garnish; never let it break the game.
  }
}

/** A wooden knock, scaled by impact strength (0..1). */
export function thock(strength) {
  const now = performance.now();
  if (now - lastThock < 50) return; // never machine-gun the speaker
  lastThock = now;
  const s = Math.min(1, strength);
  blip(220 + s * 120, 90, 0.09, 'triangle', 0.05 + s * 0.12);
}

/** A soft pop when a part is spawned. */
export function pop() {
  blip(520, 880, 0.08, 'sine', 0.08);
}

/** A snap when a plank or crate joint breaks. */
export function snap() {
  noiseBurst(0.08, 0.12, 1800);
  blip(900, 300, 0.06, 'square', 0.04);
}

/** A deep boom for the bomb. */
export function boom() {
  noiseBurst(0.5, 0.3, 320);
  blip(120, 32, 0.5, 'sine', 0.3);
}

/** A little arpeggio when a challenge is won. */
export function chime() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => {
    setTimeout(() => blip(freq, freq, 0.35, 'sine', 0.1), i * 90);
  });
}

/** A UI click. */
export function click() {
  blip(700, 900, 0.05, 'sine', 0.05);
}
