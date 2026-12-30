// Tiny WebAudio synth: ice slide, brush scrub, granite clack, score chime.
let ctx = null;
let muted = false;
let slideNodes = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopSlide();
  return muted;
}
export const isMuted = () => muted;

function noiseBuffer() {
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function startSlide() {
  if (!ctx || muted || slideNodes) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  slideNodes = { src, filter, gain };
}

export function updateSlide(speed, sweeping) {
  if (!slideNodes) return;
  slideNodes.filter.frequency.value = 500 + speed * 1.4 + (sweeping ? 700 : 0);
  slideNodes.gain.gain.value = Math.min(0.11, 0.02 + speed / 6000 + (sweeping ? 0.035 : 0));
}

export function stopSlide() {
  if (!slideNodes) return;
  try { slideNodes.src.stop(); } catch (e) { /* already stopped */ }
  slideNodes = null;
}

export function clack(strength) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1900 + Math.min(900, strength * 2), t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.09);
  gain.gain.setValueAtTime(Math.min(0.28, 0.05 + strength / 900), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

export function chime(good) {
  if (!ctx || muted) return;
  const notes = good ? [523, 659, 784, 1046] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

export function releaseWhoosh() {
  if (!ctx || muted) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(300, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.25);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  src.stop(ctx.currentTime + 0.45);
}
