let ctx = null;
export function unlockAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
}
function tone(freq, length, type, gain) {
  if (!ctx) return;
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
  osc.connect(amp).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + length);
}
export function playThrow() { tone(180, 0.18, "sine", 0.08); }
export function playHit(power) { tone(90 + Math.min(160, power), 0.12, "triangle", 0.16); }
export function playScore() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, "sine", 0.09), i * 110)); }
export function playSweep() { tone(620 + Math.random() * 180, 0.05, "sawtooth", 0.018); }
