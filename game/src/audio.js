// Lantern Alley Pinball — sound.
// One clear job: every sound the game makes, synthesized with WebAudio.
// No audio files, no network: oscillators and noise buffers built in code.

export function makeAudio() {
  return {
    ctx: null,
    enabled: true,
    master: null,
  };
}

function ensureContext(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.35;
  audio.master.connect(audio.ctx.destination);
  return audio.ctx;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensureContext(audio);
  if (!ctx || !audio.enabled) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function noiseBurst(audio, dur, vol, lowpass) {
  const ctx = ensureContext(audio);
  if (!ctx || !audio.enabled) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start();
}

export function playFlipper(audio) {
  tone(audio, 220, 0.07, 'square', 0.25, 440);
}

export function playBumper(audio) {
  tone(audio, 660, 0.12, 'sine', 0.5, 990);
  noiseBurst(audio, 0.05, 0.2, 3000);
}

export function playSlingshot(audio) {
  tone(audio, 330, 0.08, 'triangle', 0.4, 180);
}

export function playRollover(audio) {
  tone(audio, 880, 0.1, 'sine', 0.35, 1320);
}

export function playRamp(audio) {
  tone(audio, 523, 0.16, 'sine', 0.4, 1046);
  setTimeout(() => tone(audio, 784, 0.16, 'sine', 0.35, 1568), 90);
}

export function playLantern(audio) {
  tone(audio, 1046, 0.14, 'triangle', 0.4, 1318);
}

export function playMultiball(audio) {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(audio, f, 0.18, 'triangle', 0.4), i * 100));
}

export function playJackpot(audio) {
  [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => tone(audio, f, 0.22, 'sawtooth', 0.25), i * 90));
}

export function playDrain(audio) {
  tone(audio, 392, 0.5, 'sine', 0.4, 98);
}

export function playLaunch(audio) {
  tone(audio, 180, 0.25, 'sawtooth', 0.3, 720);
}

export function playClick(audio) {
  tone(audio, 1200, 0.04, 'square', 0.15);
}

export function unlockAudio(audio) {
  ensureContext(audio);
}
