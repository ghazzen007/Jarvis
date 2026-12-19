// Tiny WebAudio synth: every sound is generated, nothing to download.

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;

export function unlockAudio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.75; master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ac = null; }
  }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}
export function setMuted(m: boolean) { muted = m; if (master) master.gain.value = m ? 0 : 0.75; }
export function isMuted() { return muted; }
export function suspendAudio(s: boolean) { if (!ac) return; if (s) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); }

function nz(dur: number, f0: number, f1: number, vol: number, type: BiquadFilterType = 'bandpass', q = 1.2, delay = 0) {
  if (!ac || !master || !noise || muted) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(); s.buffer = noise;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}
function tone(dur: number, f0: number, f1: number, vol: number, type: OscillatorType = 'square', delay = 0) {
  if (!ac || !master || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  whoosh: () => nz(0.11, 2600, 900, 0.22),
  whooshHeavy: () => { nz(0.18, 1800, 400, 0.3); },
  hit: () => { nz(0.08, 2200, 500, 0.45); tone(0.1, 170, 70, 0.3, 'sine'); },
  hitHeavy: () => { nz(0.16, 1400, 180, 0.6); tone(0.22, 120, 38, 0.5, 'sine'); nz(0.3, 300, 80, 0.2, 'lowpass', 0.7, 0.03); },
  jump: () => { nz(0.08, 900, 2400, 0.1); },
  land: () => { nz(0.08, 500, 120, 0.22, 'lowpass', 0.8); tone(0.07, 110, 60, 0.12, 'sine'); },
  dash: () => { nz(0.16, 600, 3200, 0.18, 'bandpass', 0.8); },
  step: () => { nz(0.05, 420, 160, 0.08, 'lowpass', 0.9); },
  hurt: () => { tone(0.22, 280, 90, 0.18, 'sawtooth'); nz(0.14, 900, 300, 0.3); },
  bolt: () => { tone(0.22, 700, 1500, 0.05, 'triangle'); nz(0.2, 3000, 1100, 0.1); },
  fire: () => nz(0.42, 400, 1900, 0.24, 'lowpass', 0.8),
  warn: () => tone(0.16, 540, 520, 0.045, 'triangle'),
  boom: () => { nz(0.5, 600, 60, 0.55, 'lowpass', 0.6); tone(0.4, 90, 30, 0.45, 'sine'); },
  stagger: () => { tone(0.3, 220, 110, 0.12, 'square'); nz(0.3, 2000, 300, 0.25); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(0.45, f, f, 0.08, 'square', i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(0.5, f, f * 0.98, 0.08, 'triangle', i * 0.18)),
};

// Dark minor loop, scheduled ahead of time so it never stutters.
let next = 0, beat = 0;
let musicOn = false;
let intense = false;
const ARP = [57, 60, 64, 67, 65, 64, 60, 62], BASS = [45, 45, 41, 43];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export function setMusic(on: boolean, hard = false) { musicOn = on; intense = hard; }
export function tickMusic() {
  if (!ac || !musicOn || muted) return;
  const spb = 60 / 116 / 2;
  if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.25) {
    const d = next - ac.currentTime, up = intense ? 12 : 0;
    if (beat % 4 === 0) { const f = mtof(BASS[(beat >> 4) % 4]); tone(0.5, f, f * 0.99, 0.08, 'sawtooth', d); }
    const a = mtof(ARP[beat % 8] + up); tone(0.15, a, a, 0.022, 'square', d);
    if (intense && beat % 2 === 0) nz(0.04, 6000, 3000, 0.035, 'highpass', 1, d);
    next += spb; beat++;
  }
}
