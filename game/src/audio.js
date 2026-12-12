// Procedural WebAudio: dripping water, a low flooded drone, key chimes, door
// groans and warden shouts — no audio files, everything synthesised in code.
let ctx = null;
let master = null;
export function ensureAudio(muted) {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.16;
    master.connect(ctx.destination);
    const drone = ctx.createOscillator();
    const droneGain = ctx.createGain();
    drone.type = 'sine'; drone.frequency.value = 55;
    droneGain.gain.value = 0.05;
    drone.connect(droneGain).connect(master);
    drone.start();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07; lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(droneGain.gain);
    lfo.start();
  } catch { ctx = null; }
}
export function setMuted(muted) { if (master) master.gain.value = muted ? 0 : 0.16; }
function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}
export const sfx = {
  coin() { tone(1180, 0.09, 'triangle', 0.35); tone(1560, 0.14, 'triangle', 0.25); },
  gem() { tone(880, 0.12, 'sine', 0.4); tone(1320, 0.2, 'sine', 0.35); tone(1760, 0.3, 'sine', 0.25); },
  key() { tone(660, 0.14, 'triangle', 0.5); tone(990, 0.22, 'triangle', 0.45); },
  door() { tone(120, 0.55, 'sawtooth', 0.22, -55); tone(240, 0.4, 'square', 0.1, -90); },
  gate() { tone(392, 0.3, 'triangle', 0.5); tone(587, 0.4, 'triangle', 0.5); tone(784, 0.65, 'triangle', 0.5); },
  alarm() { tone(740, 0.16, 'square', 0.3, 220); tone(740, 0.16, 'square', 0.3, 220); },
  trap() { tone(190, 0.2, 'sawtooth', 0.35, -110); },
  decoy() { tone(1500, 0.25, 'sine', 0.25, 700); },
  boon() { tone(523, 0.2, 'triangle', 0.45); tone(784, 0.35, 'triangle', 0.45); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.5), i * 140)); },
  lose() { tone(320, 0.8, 'sawtooth', 0.3, -210); },
  drip() { tone(900 + Math.random() * 500, 0.07, 'sine', 0.06, -500); },
};
