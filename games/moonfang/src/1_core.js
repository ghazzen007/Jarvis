{
const AS = window.__ASSETS, META = AS.detMeta;
const ORIGIN = 120.9;             // detective's idle head x inside the source GIF (native px)
const H = 270, GROUND = 238;
let W = 480;
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let RS = 2; const SP = v => Math.round(v * RS) / RS; // sub-pixel snap to the backing grid
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[(Math.random() * a.length) | 0];

/* ---------- images ---------- */
function load(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(i); i.src = src; }); }
function tint(img, color) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c;
}
let IMG = {};
const FR = (key, anim, i) => AS[key].meta[anim][i];

/* draw an atlas frame m = [sx,sy,w,h,ox,oy] anchored at (x, y=ground), source art faces right */
function spr(key, m, x, y, face, o) {
  o = o || {};
  const left = SP(face > 0 ? x + m[4] : x - m[4] - m[2]), top = SP(y + m[5]);
  const a0 = o.alpha == null ? 1 : o.alpha;
  ctx.save(); ctx.globalAlpha = a0;
  if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); ctx.translate(-x, -y); }
  ctx.translate(left + (face < 0 ? m[2] : 0), top); if (face < 0) ctx.scale(-1, 1);
  ctx.drawImage(o.img || IMG[key], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]);
  if (o.white > 0) { ctx.globalAlpha = a0 * Math.min(1, o.white); ctx.drawImage(IMG[key + 'W'], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); }
  if (o.red > 0) { ctx.globalAlpha = a0 * Math.min(1, o.red); ctx.drawImage(IMG[key + 'R'], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); }
  ctx.restore();
}

/* ---------- audio ---------- */
let AC = null, master = null, muted = false, musicOn = false;
function audio() {
  if (AC) { if (AC.state === 'suspended' && G.mode !== 'pause') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(AC.destination);
  } catch (e) { AC = null; }
}
function noiseBuf() {
  if (noiseBuf.b) return noiseBuf.b;
  const b = AC.createBuffer(1, AC.sampleRate * 1.2, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf.b = b;
}
function nz(dur, f0, f1, vol, type = 'bandpass', q = 1.2, delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf();
  const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}
function tone(dur, f0, f1, vol, type = 'square', delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay;
  const o = AC.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  step() { nz(0.07, 500, 140, 0.12, 'lowpass', 0.9); },
  swing() { nz(0.12, 2500, 900, 0.25); },
  whoosh() { nz(0.18, 900, 3000, 0.22, 'bandpass', 0.8); },
  hit() { nz(0.09, 1800, 400, 0.5); tone(0.12, 160, 60, 0.35, 'sine'); },
  heavy() { nz(0.16, 1200, 200, 0.6); tone(0.2, 120, 40, 0.5, 'sine'); },
  slash() { nz(0.22, 5000, 700, 0.35, 'highpass', 0.7); tone(0.15, 900, 300, 0.06, 'sawtooth'); },
  clang() { tone(0.25, 1400, 1300, 0.08, 'triangle'); tone(0.3, 2100, 2000, 0.05, 'sine'); nz(0.08, 6000, 3000, 0.2, 'highpass'); },
  jump() { tone(0.12, 220, 440, 0.08, 'square'); },
  dodge() { nz(0.15, 400, 2400, 0.2, 'bandpass', 0.6); },
  perfect() { tone(0.3, 880, 1760, 0.08, 'triangle'); tone(0.4, 1320, 2640, 0.05, 'sine', 0.05); },
  hurt() { tone(0.25, 300, 90, 0.2, 'sawtooth'); nz(0.15, 900, 300, 0.3); },
  fire() { nz(0.4, 400, 1800, 0.25, 'lowpass', 0.8); },
  roarfire() { nz(1.1, 200, 900, 0.3, 'lowpass', 0.7); tone(0.9, 90, 60, 0.18, 'sawtooth'); },
  bolt() { tone(0.25, 700, 1400, 0.06, 'triangle'); nz(0.2, 3000, 1200, 0.12); },
  boom() { nz(0.5, 600, 60, 0.6, 'lowpass', 0.6); tone(0.4, 90, 30, 0.5, 'sine'); },
  pop() { nz(0.25, 1500, 200, 0.35, 'lowpass', 0.8); tone(0.15, 300, 80, 0.15, 'square'); },
  warn() { tone(0.18, 520, 500, 0.05, 'triangle'); },
  roar() { nz(0.9, 300, 120, 0.4, 'lowpass', 0.5); tone(0.8, 110, 70, 0.25, 'sawtooth'); tone(0.8, 165, 100, 0.12, 'sawtooth'); },
  howl() { if (!AC) return; const t = AC.currentTime; for (const [m, v] of [[1, .14], [1.5, .07], [2.01, .05]]) { const o = AC.createOscillator(); o.type = 'sawtooth'; const g = AC.createGain(); const lf = AC.createOscillator(); const lg = AC.createGain(); lf.frequency.value = 6; lg.gain.value = 9 * m; lf.connect(lg); lg.connect(o.frequency); o.frequency.setValueAtTime(260 * m, t); o.frequency.linearRampToValueAtTime(520 * m, t + 0.35); o.frequency.linearRampToValueAtTime(430 * m, t + 1.1); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2); const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1800; o.connect(fl); fl.connect(g); g.connect(master); o.start(t); lf.start(t); o.stop(t + 1.3); lf.stop(t + 1.3); } },
  transform() { [0, .08, .16, .24].forEach((d, i) => tone(0.5, [196, 247, 294, 392][i], [196, 247, 294, 392][i] * 2, 0.07, 'triangle', d)); nz(0.8, 200, 4000, 0.2, 'bandpass', 0.6, 0.1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(0.45, f, f, 0.09, 'square', i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(0.5, f, f * 0.98, 0.09, 'triangle', i * 0.18)); },
};
function snd(n) { if (AC && !muted) SFX[n](); }
function buzz(ms) { try { if (navigator.vibrate && !muted) navigator.vibrate(ms); } catch (e) {} }

/* per-chapter music: bass pulse + minor arpeggio, tempo and key per chapter */
const SONGS = [
  { bpm: 104, arp: [57, 60, 64, 67, 65, 64, 60, 62], bass: [45, 45, 41, 43], wave: 'square' },
  { bpm: 122, arp: [55, 58, 62, 58, 60, 63, 62, 58], bass: [43, 43, 46, 41], wave: 'square' },
  { bpm: 132, arp: [62, 65, 69, 72, 70, 69, 65, 67], bass: [50, 50, 46, 48], wave: 'triangle' },
  { bpm: 112, arp: [57, 60, 64, 67, 65, 64, 60, 62], bass: [45, 45, 41, 43], wave: 'square' },
  { bpm: 142, arp: [52, 55, 59, 62, 63, 62, 59, 55], bass: [40, 40, 36, 38], wave: 'sawtooth' },
];
let nextBeat = 0, beatN = 0;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function music() {
  if (!AC || !musicOn || muted) return;
  const S = SONGS[G.stage || 0], spb = 60 / S.bpm / 2;
  if (nextBeat < AC.currentTime) nextBeat = AC.currentTime + 0.05;
  while (nextBeat < AC.currentTime + 0.25) {
    const d = nextBeat - AC.currentTime;
    const intense = G.boss && G.boss.phase === 2 ? 1 : 0;
    const bn = S.bass[(beatN >> 4) % 4];
    if (beatN % 4 === 0) tone(0.5, mtof(bn), mtof(bn) * 0.99, 0.09, 'sawtooth', d);
    if (intense && beatN % 4 === 2) tone(0.2, mtof(bn), mtof(bn), 0.05, 'sawtooth', d);
    const n = S.arp[beatN % 8] + (intense ? 12 : 0);
    tone(0.16, mtof(n), mtof(n), 0.022, S.wave, d);
    if (beatN % 8 === 4) nz(0.08, 300, 120, 0.12, 'lowpass', 1, d);
    if (intense && beatN % 2 === 0) nz(0.05, 6000, 3000, 0.04, 'highpass', 1, d);
    nextBeat += spb; beatN++;
  }
}

/* ---------- input ---------- */
const keys = { l: 0, r: 0 }, press = { a: 0, j: 0, s: 0, w: 0, d: 0 };
function bindBtn(id, onDown, onUp) {
  const el = $(id); let pid = null;
  el.addEventListener('pointerdown', e => { e.preventDefault(); audio(); pid = e.pointerId; try { el.setPointerCapture(pid); } catch (_) {} el.classList.add('down'); onDown(); });
  const up = e => { if (pid !== e.pointerId) return; pid = null; el.classList.remove('down'); onUp && onUp(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
bindBtn('bL', () => keys.l = 1, () => keys.l = 0);
bindBtn('bR', () => keys.r = 1, () => keys.r = 0);
bindBtn('bA', () => press.a = 0.25);
bindBtn('bJ', () => press.j = 0.15);
bindBtn('bS', () => press.s = 0.2);
bindBtn('bW', () => press.w = 0.2);
bindBtn('bD', () => press.d = 0.18);
addEventListener('keydown', e => {
  if (e.repeat) return; audio();
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.l = 1;
  else if (k === 'arrowright' || k === 'd') keys.r = 1;
  else if (k === 'j' || k === 'x') press.a = 0.25;
  else if (k === 'k' || k === ' ' || k === 'arrowup' || k === 'w' || k === 'z') press.j = 0.15;
  else if (k === 'l' || k === 'c') press.s = 0.2;
  else if (k === 'i' || k === 'v') press.w = 0.2;
  else if (k === 'shift' || k === ';' || k === 'arrowdown' || k === 's') press.d = 0.18;
  else if (k === 'p' || k === 'escape') togglePause();
  else return;
  e.preventDefault();
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.l = 0;
  if (k === 'arrowright' || k === 'd') keys.r = 0;
});
addEventListener('contextmenu', e => e.preventDefault());

/* ---------- layout ---------- */
function layout() {
  const vw = innerWidth, vh = innerHeight, portrait = vh > vw;
  W = portrait ? 400 : Math.round(clamp(H * vw / vh, 400, 600));
  const s = portrait ? vw / W : Math.min(vw / W, vh / H);
  RS = s * (devicePixelRatio || 1) >= 1.9 ? 2 : 1; // sharper backing store on phones
  if (cv.width !== W * RS || cv.height !== H * RS) { cv.width = W * RS; cv.height = H * RS; if (G.bgW !== W) G.bg = null; }
  cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px';
  ctx.imageSmoothingEnabled = false;
  if (G.p) G.p.x = clamp(G.p.x, 16, W - 16);
  if (G.boss) G.boss.x = clamp(G.boss.x, 40, W - 40);
}
addEventListener('resize', layout);
addEventListener('orientationchange', () => setTimeout(layout, 200));

/* ---------- chapters ---------- */
const STAGES = [
  { name: 'Cemetery Gate', title: 'Ember imps crawl from the graves', boss: 'Ember Imps', bar: 'fire',
    sky: ['#070a1a', '#141a38', '#2a2b4c'], moon: '#eeeadb', far: '#1a1f3f', mid: '#121531', grd: ['#2a2c45', '#0f1020'], line: '#4a5078', glow: 'rgba(255,90,60,', amb: 'fireflies', set: 'grave' },
  { name: 'Chapel Road', title: 'The cult hired a professional', boss: 'Vance, the Hired Fist', bar: 'steel',
    sky: ['#0a0c18', '#1b1830', '#3a2a3a'], moon: '#f1dfc0', far: '#1d1a2e', mid: '#120f1f', grd: ['#2e2833', '#100d14'], line: '#5a4c58', glow: 'rgba(255,190,110,', amb: 'rain', set: 'street' },
  { name: 'Moon Bridge', title: 'An exile waits where the river sleeps', boss: 'Raven, the Exiled Blade', bar: 'violet',
    sky: ['#0b0a20', '#22184a', '#4a2d5e'], moon: '#f6eaff', far: '#1e1840', mid: '#140f2c', grd: ['#2f2a48', '#100d1e'], line: '#6a5a8e', glow: 'rgba(200,140,255,', amb: 'petals', set: 'bridge' },
  { name: 'Blue Pyre Ruins', title: 'The fire that does not warm', boss: 'Wraith of the Blue Pyre', bar: '',
    sky: ['#050816', '#0f1a3a', '#1c2c55'], moon: '#dfeaff', far: '#152048', mid: '#0d1433', grd: ['#22304f', '#0b1020'], line: '#4a6a9e', glow: 'rgba(77,157,255,', amb: 'blue', set: 'grave' },
  { name: 'Throne of Cinders', title: 'The king of fire takes his crown', boss: 'Leonis, the Cinder King', bar: 'fire',
    sky: ['#120505', '#3a0e0a', '#6a2410'], moon: '#ffb070', far: '#2a0c0a', mid: '#1a0606', grd: ['#3a1c14', '#120606'], line: '#8a3a20', glow: 'rgba(255,120,40,', amb: 'embers', set: 'throne' },
];

/* ---------- backgrounds ---------- */
function circ(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
function makeBG() {
  const T = STAGES[G.stage || 0], BW = W + 40;
  const c = document.createElement('canvas'); c.width = BW; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, T.sky[0]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[2]);
  x.fillStyle = g; x.fillRect(0, 0, BW, H);
  let seed = 7 + (G.stage || 0) * 13; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < BW * 0.35; i++) { x.fillStyle = R() < 0.15 ? '#cfe0ff' : '#6f7cb0'; x.globalAlpha = T.set === 'throne' ? 0.25 : 1; x.fillRect((R() * BW) | 0, (R() * 150) | 0, 1, 1); }
  x.globalAlpha = 1;
  // moon
  const mx = Math.round(BW * 0.7), my = 58, mr = T.set === 'bridge' ? 34 : T.set === 'throne' ? 30 : 26;
  const gl = x.createRadialGradient(mx, my, 10, mx, my, 100); gl.addColorStop(0, T.set === 'throne' ? 'rgba(255,140,60,.45)' : 'rgba(230,236,255,.35)'); gl.addColorStop(1, 'rgba(230,236,255,0)');
  x.fillStyle = gl; x.fillRect(mx - 100, my - 100, 200, 200);
  x.fillStyle = T.moon; circ(x, mx, my, mr);
  x.fillStyle = 'rgba(0,0,0,.12)'; circ(x, mx - 8, my - 6, 6); circ(x, mx + 9, my + 5, 4); circ(x, mx + 2, my + 14, 3); circ(x, mx - 12, my + 10, 3);
  // far layer
  x.fillStyle = T.far;
  if (T.set === 'grave') {
    let px = -10;
    while (px < BW + 20) {
      const w = 14 + R() * 26, h = 40 + R() * 70, base = GROUND - 18;
      x.fillRect(px, base - h, w, h + 18);
      x.beginPath(); x.moveTo(px - 2, base - h); x.lineTo(px + w / 2, base - h - 14 - R() * 20); x.lineTo(px + w + 2, base - h); x.fill();
      if (R() < 0.6) { x.fillStyle = 'rgba(120,140,220,.25)'; x.fillRect(px + w / 2 - 2, base - h + 10, 4, 7); x.fillStyle = T.far; }
      px += w + R() * 18;
    }
  } else if (T.set === 'street') {
    let px = -10;
    while (px < BW + 20) {
      const w = 34 + R() * 40, h = 60 + R() * 60, base = GROUND - 10;
      x.fillRect(px, base - h, w, h + 10);
      x.beginPath(); x.moveTo(px - 4, base - h); x.lineTo(px + w / 2, base - h - 20 - R() * 14); x.lineTo(px + w + 4, base - h); x.fill();
      for (let wy = base - h + 12; wy < base - 14; wy += 16) for (let wx = px + 6; wx < px + w - 8; wx += 12) if (R() < 0.35) { x.fillStyle = R() < 0.5 ? 'rgba(255,196,110,.55)' : 'rgba(255,170,90,.3)'; x.fillRect(wx, wy, 5, 7); x.fillStyle = T.far; }
      if (R() < 0.3) { x.fillRect(px + w * 0.3, base - h - 50, 10, 40); x.beginPath(); x.moveTo(px + w * 0.3 - 3, base - h - 50); x.lineTo(px + w * 0.3 + 5, base - h - 74); x.lineTo(px + w * 0.3 + 13, base - h - 50); x.fill(); }
      px += w + R() * 10;
    }
  } else if (T.set === 'bridge') {
    x.beginPath(); x.moveTo(0, GROUND - 40);
    for (let i = 0; i <= BW; i += 20) x.lineTo(i, GROUND - 60 - Math.abs(Math.sin(i * 0.013 + 1)) * 50 - R() * 10);
    x.lineTo(BW, GROUND); x.lineTo(0, GROUND); x.fill();
    // river shimmer
    x.fillStyle = 'rgba(160,140,255,.10)'; x.fillRect(0, GROUND - 30, BW, 30);
    for (let i = 0; i < BW / 6; i++) { x.fillStyle = `rgba(230,220,255,${0.1 + R() * 0.2})`; x.fillRect(R() * BW, GROUND - 28 + R() * 26, 3 + R() * 8, 1); }
  } else {
    // throne hall: pillars and banners
    for (let px = 10; px < BW; px += 70) {
      x.fillStyle = T.far; x.fillRect(px, 40, 22, GROUND - 40); x.fillRect(px - 4, 36, 30, 8); x.fillRect(px - 4, GROUND - 14, 30, 14);
      x.fillStyle = '#5a1010'; x.fillRect(px + 30, 50, 16, 70); x.beginPath(); x.moveTo(px + 30, 120); x.lineTo(px + 38, 112); x.lineTo(px + 46, 120); x.fill();
      x.fillStyle = '#c08a2a'; x.fillRect(px + 34, 70, 8, 8);
    }
    x.fillStyle = 'rgba(255,90,30,.08)'; x.fillRect(0, 0, BW, GROUND);
  }
  // mid layer
  x.fillStyle = T.mid;
  if (T.set === 'grave') {
    for (let ax = -20; ax < BW + 40; ax += 70 + R() * 30) {
      const ah = 60 + R() * 30, aw = 46;
      x.fillRect(ax, GROUND - ah, 8, ah); x.fillRect(ax + aw, GROUND - ah, 8, ah);
      x.beginPath(); x.moveTo(ax, GROUND - ah); x.quadraticCurveTo(ax + aw / 2 + 4, GROUND - ah - 34, ax + aw + 8, GROUND - ah); x.lineTo(ax + aw + 8, GROUND - ah + 6); x.quadraticCurveTo(ax + aw / 2 + 4, GROUND - ah - 22, ax, GROUND - ah + 6); x.fill();
    }
    x.fillStyle = '#0d0f24';
    for (let i = 0; i < BW / 40; i++) { const gx = R() * BW, gh = 8 + R() * 10; x.fillRect(gx, GROUND - gh, 7, gh); x.fillRect(gx + 1, GROUND - gh - 2, 5, 2); if (R() < 0.4) { x.fillRect(gx + 2, GROUND - gh - 8, 3, 8); x.fillRect(gx, GROUND - gh - 6, 7, 2); } }
  } else if (T.set === 'street') {
    for (let lx = 40; lx < BW; lx += 150) { x.fillRect(lx, GROUND - 70, 3, 70); x.fillRect(lx - 4, GROUND - 74, 11, 5); }
    x.fillRect(0, GROUND - 14, BW, 4); for (let fx = 0; fx < BW; fx += 8) x.fillRect(fx, GROUND - 22, 2, 22);
  } else if (T.set === 'bridge') {
    x.fillRect(0, GROUND - 26, BW, 4); x.fillRect(0, GROUND - 6, BW, 6);
    for (let bx = 0; bx < BW; bx += 26) x.fillRect(bx, GROUND - 26, 4, 22);
    for (let lx = 60; lx < BW; lx += 170) { x.fillRect(lx, GROUND - 64, 4, 40); x.fillRect(lx - 4, GROUND - 68, 12, 5); }
  } else {
    x.fillRect(BW / 2 - 40, GROUND - 60, 80, 60); x.fillRect(BW / 2 - 30, GROUND - 100, 60, 44); x.fillRect(BW / 2 - 34, GROUND - 106, 68, 8);
    x.fillStyle = '#8a5a18'; x.fillRect(BW / 2 - 26, GROUND - 98, 52, 2);
  }
  // ground
  const gg = x.createLinearGradient(0, GROUND, 0, H); gg.addColorStop(0, T.grd[0]); gg.addColorStop(1, T.grd[1]);
  x.fillStyle = gg; x.fillRect(0, GROUND, BW, H - GROUND);
  x.fillStyle = T.line; x.fillRect(0, GROUND, BW, 1);
  x.fillStyle = 'rgba(0,0,0,.3)';
  for (let row = 0; row < 4; row++) { const yy = GROUND + 6 + row * 7; x.fillRect(0, yy, BW, 1); for (let tx = (row % 2) * 12; tx < BW; tx += 24) x.fillRect(tx, yy - 6, 1, 6); }
  x.fillStyle = T.glow + '.18)';
  for (let i = 0; i < BW / 30; i++) { let cx = R() * BW, cy = GROUND + 3 + R() * 22; for (let k = 0; k < 6; k++) { x.fillRect(cx | 0, cy | 0, 2, 1); cx += R() * 4 - 1; cy += R() * 2 - 1; } }
  return c;
}
/* light sources drawn live (flicker) per chapter */
function lights() {
  const T = STAGES[G.stage || 0];
  const L = [];
  if (T.set === 'street') for (let lx = 40; lx < W + 40; lx += 150) L.push([lx + 1 - 20, GROUND - 72, 'rgba(255,190,110,']);
  if (T.set === 'bridge') for (let lx = 60; lx < W + 40; lx += 170) L.push([lx + 2 - 20, GROUND - 66, 'rgba(210,170,255,']);
  if (T.set === 'throne') for (let px = 10; px < W + 40; px += 140) L.push([px + 11 - 20, GROUND - 30, 'rgba(255,120,40,']);
  return L;
}
