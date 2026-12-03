// Merapi Grand Prix: sound. One job: every sound the game makes,
// synthesised with WebAudio, no audio files, no network.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 60;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();
  return ctx;
}

/** Start audio on the first user gesture; browsers block it before that. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
}

/** Engine hum follows the player's speed. Call every frame. */
export function engineSound(speedRatio, racing) {
  if (!ctx || muted || !racing) {
    if (engineGain) engineGain.gain.value = 0;
    return;
  }
  engineOsc.frequency.value = 55 + speedRatio * 165;
  engineGain.gain.value = 0.03 + speedRatio * 0.05;
}

function blip(freq, dur, type, vol) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}

/** Countdown beep: low for 3-2-1, high for GO. */
export function beepCountdown(go) {
  blip(go ? 880 : 440, go ? 0.35 : 0.16, 'square', 0.12);
}

/** Short chime when a lap is completed. */
export function chimeLap() {
  blip(660, 0.12, 'sine', 0.15);
  setTimeout(() => blip(990, 0.2, 'sine', 0.15), 110);
}

/** Fanfare when the player crosses the finish line. */
export function fanfareFinish() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.18), i * 130));
}

/** Skid noise while drifting; call sparingly, it is a burst. */
export function skidNoise() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.12);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1200;
  const g = ctx.createGain();
  g.gain.value = 0.08;
  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(t);
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}

export function isMuted() {
  return muted;
}
