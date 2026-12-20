
/* ---------- game state ---------- */
const G = { zoom: 0, zf: null, kx: 0, mode: 'menu', stage: 0, t: 0, shake: 0, stop: 0, flash: 0, flashC: '#fff', parts: [], nums: [], proj: [], haz: [], mobs: [], ghosts: [], banner: null, slow: 1, bg: null, moonFlare: 0, time: 0, hitsTaken: 0, combo: 0, comboT: 0, maxCombo: 0, score: 0, run: null };
let progress = 0;

const HUMAN = {
  idle: { f: [0, 7], d: [900, 140], loop: 1, m: 'head' },
  walk: { f: [15, 0, 36, 0], d: [120, 120, 120, 120], loop: 1, m: 'head' },
  jab: { f: [2, 3, 4, 5], d: [50, 90, 70, 60], m: 'abs', hit: { 1: { dmg: 4, kb: 40 } } },
  jab2: { f: [8, 9, 10, 5], d: [50, 90, 70, 60], m: 'abs', hit: { 1: { dmg: 5, kb: 40 } } },
  cross: { f: [11, 12, 13, 14, 15], d: [70, 100, 90, 80, 90], m: 'abs', hit: { 1: { dmg: 11, kb: 110, heavy: 1 } } },
  kick: { f: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36], d: [60, 60, 60, 60, 70, 60, 60, 60, 70, 80, 70, 60, 60, 60, 60, 60, 60, 60, 70], m: 'abs', hit: { 4: { dmg: 6, kb: 30 }, 7: { dmg: 5, kb: 30 }, 8: { dmg: 7, kb: 40 }, 9: { dmg: 11, kb: 120, heavy: 1 } } },
  up: { f: [19], d: [999], loop: 1, m: 'head' },
  top: { f: [35], d: [999], loop: 1, m: 'head' },
  fall: { f: [34], d: [999], loop: 1, m: 'head' },
  land: { f: [36], d: [90], m: 'head' },
  air: { f: [21, 22, 23, 24], d: [50, 100, 80, 80], m: 'head', hit: { 1: { dmg: 7, kb: 50 } } },
  hurt: { f: [14, 33, 15, 36], d: [110, 100, 90, 70], m: 'head' },
  dodge: { f: [18, 34, 35, 36], d: [45, 90, 80, 120], m: 'head' },
};

function newPlayer(keep) {
  const p = { x: 90, z: 0, vz: 0, vx: 0, kb: 0, face: 1, hp: 100, max: 100, form: 'human', meter: 0, st: 'idle', anim: 'idle', ai: 0, at: 0, hits: {}, inv: 0, cd: 0, hcd: 0, dcd: 0, combo: 0, t: 0, airUsed: 0, ang: 0, rot: 0, sq: 0, flash: 0, sx: 1, sy: 1, dead: 0, hurtT: 9 };
  if (keep) { p.hp = keep.hp; p.meter = keep.meter; }
  return p;
}
function setAnim(p, a) { p.anim = a; p.ai = 0; p.at = 0; p.hits = {}; }
function stepAnim(p, dt) {
  const A = (p.form === 'ronin' ? RONIN : HUMAN)[p.anim]; p.at += dt * 1000;
  while (p.at >= A.d[p.ai]) {
    p.at -= A.d[p.ai]; p.ai++;
    if (p.ai >= A.f.length) { if (A.loop) p.ai = 0; else { p.ai = A.f.length - 1; return true; } }
  }
  return false;
}

/* ---------- particles / fx ---------- */
function part(x, y, vx, vy, life, color, size = 1, grav = 0, add = 0) { if (G.parts.length < 650) G.parts.push({ x, y, vx, vy, life, max: life, color, size, grav, add }); }
function burst(x, y, n, colors, sp = 80, life = 0.5, grav = 120, size = 2) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = rnd(sp * 0.3, sp); part(x, y, Math.cos(a) * s, Math.sin(a) * s - sp * 0.3, rnd(life * 0.5, life), colors[(Math.random() * colors.length) | 0], size, grav, 1); }
}
function spray(x, y, dir, n, colors, sp = 160) { // 90 degree arc away from hit
  for (let i = 0; i < n; i++) { const a = (dir > 0 ? 0 : Math.PI) + rnd(-0.8, 0.8) * (dir > 0 ? 1 : -1), s = rnd(sp * 0.4, sp); part(x, y, Math.cos(a) * s, Math.sin(a) * s - 30, rnd(0.2, 0.4), pick(colors), Math.random() < 0.3 ? 2 : 1, 200, 1); }
}
function num(x, y, v, c = '#fff', big) { G.nums.push({ x: clamp(x, 34, W - 34), y, v, t: 0, c, big }); }
function shake(v) { G.shake = Math.max(G.shake, v); }
function punch(z, x, y) { G.zoom = Math.max(G.zoom, z); G.zf = { x, y }; }
/* sword trail: angles in facing-right space (0 = forward, +PI/2 = down). sy squashes the arc into an ellipse */
function trail(p, o) { G.haz.push(Object.assign({ type: 'trail', x: p.x, z: p.z, face: p.face, t: 0, dur: 0.26, r: 60, w: 16, ox: 6, oy: -58, sy: 1, a0: -2, a1: 1, hot: '#ffffff', cold: '#5aa8ff' }, o)); }
function banner(text, sub, dur = 2.2, col) { G.banner = { text, sub, t: 0, dur, col }; }
function dust(x, n) { for (let i = 0; i < n; i++) part(x + rnd(-8, 8), GROUND - 1, rnd(-40, 40), rnd(-30, -5), rnd(0.2, 0.45), '#8a8aa8', 1, 40); }
const PAL = {
  blue: ['#1d3cff', '#3d8bff', '#8fd0ff', '#e8f6ff'],
  fire: ['#b3200c', '#ff5a1a', '#ffb23d', '#fff2b0'],
  purple: ['#4a1d8f', '#8a3dff', '#c99bff', '#f3e8ff'],
};
const HITC = { blue: ['#ffffff', '#bfe6ff', '#4d9dff'], fire: ['#fff2b0', '#ffb23d', '#ff5a1a'], purple: ['#fff', '#e2c8ff', '#9a5cff'], steel: ['#fff', '#ffe9b0', '#ff9a6a'] };

/* ---------- player ---------- */
function pBox(p) { return p.form === 'ronin' ? { x0: p.x - 12, x1: p.x + 12, y0: GROUND - p.z - 100, y1: GROUND - p.z } : { x0: p.x - 9, x1: p.x + 9, y0: GROUND - p.z - 62, y1: GROUND - p.z }; }
function overlap(a, b) { return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0; }
const SPEED = { human: 104, ronin: 96 };
function nearestFoe(p) {
  let best = null, bd = 1e9;
  for (const t of targets()) { const d = Math.abs(t.x - p.x); if (d < bd) { bd = d; best = t; } }
  return best;
}
function faceFoe(p) { const f = nearestFoe(p); if (f) p.face = f.x >= p.x ? 1 : -1; }
function dirInput() { return (keys.r ? 1 : 0) - (keys.l ? 1 : 0); }

function startHumanAttack(p, step) {
  const d = dirInput(); if (d) p.face = d; else faceFoe(p);
  p.st = 'attack'; p.combo = step; setAnim(p, ['jab', 'jab2', 'cross'][step]); p.vx = 0; snd('swing');
}
function startDodge(p) {
  const d = dirInput(); const dir = d || -p.face; // no direction: back-step away from where you face
  p.st = 'dodge'; p.t = 0; p.ddir = dir; p.inv = Math.max(p.inv, 0.32); p.dcd = 0.55; p.perfectOk = 1; p.gT = 0;
  setAnim(p, 'dodge');
  snd('dodge'); dust(p.x, 6);
}
const DODGE_T = 0.28;
function tickDodge(p, dt) {
  p.t += dt; stepAnim(p, dt);
  const k = Math.min(1, p.t / DODGE_T), e = 1 - k;
  p.vx = p.ddir * (p.form === 'ronin' ? 330 : 350) * (0.15 + 0.85 * e * e); // fast burst that eases out
  p.rot = p.ddir * 0.14 * Math.sin(Math.PI * Math.min(1, k * 1.2)) * (p.form === 'ronin' ? 0.5 : 1);
  p.gT -= dt;
  if (p.gT <= 0 && k < 0.8) {
    p.gT = 0.03;
    G.ghosts.push(p.form === 'ronin' ? { key: 'ronin', m: roninM(p), x: p.x, z: p.z, face: p.face, t: 0 } : { x: p.x, z: p.z, face: p.face, form: p.form, anim: p.anim, ai: p.ai, t: 0, rot: p.rot });
  }
  if (Math.random() < 0.5 * e) part(p.x - p.ddir * 6, GROUND - 1, -p.ddir * rnd(20, 60), rnd(-25, -5), 0.3, '#8a8aa8', 1, 40);
  if (p.t > DODGE_T) { p.st = 'idle'; p.vx = 0; p.rot = 0; setAnim(p, 'idle'); dust(p.x, 3); }
}
function updatePlayer(p, dt) {
  p.hurtT += dt; p.sq = Math.max(0, p.sq - dt * 7); p.inv -= dt; p.cd -= dt; p.hcd -= dt; p.dcd -= dt; p.flash = Math.max(0, p.flash - dt * 6);
  for (const k in press) press[k] = Math.max(0, press[k] - dt);
  if (p.dead) { p.t += dt; p.ang = Math.min(1.45, p.t * 3.5); return; }
  if (p.form === 'ronin' && p.st !== 'transform' && p.st !== 'revert') {
    p.meter -= dt * 100 / 40; // ~40 s, hits extend it
    if (p.meter <= 0) { p.meter = 0; revert(p); }
  }
  const d = dirInput(), grounded = p.z <= 0;
  if (press.d && p.dcd <= 0 && grounded && p.st !== 'transform' && p.st !== 'revert' && p.st !== 'dodge' && !(p.st === 'special' && p.ai >= 3 && p.ai < 14)) { press.d = 0; startDodge(p); }
  if (p.st === 'dodge') tickDodge(p, dt);
  else if (p.form === 'human') updateHuman(p, dt, d, grounded); else updateRonin(p, dt, d, grounded);
  if (p.st !== 'dodge' && p.st !== 'hurt') p.rot *= Math.pow(0.0005, dt);
  if (p.st !== 'transform' && p.st !== 'revert') {
    p.x += (p.vx + p.kb) * dt; p.kb *= Math.pow(0.002, dt);
    if (p.z > 0 || p.vz > 0) { p.vz -= 950 * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; land(p); } }
  }
  p.x = clamp(p.x, 16, W - 16);
  // bodies push (not while dodging: you dash through)
  const b = G.boss;
  if (b && b.alpha > 0.5 && b.st !== 'dying' && p.st !== 'dodge' && p.z < 70 && (b.z || 0) < 40 && b.solid !== false) {
    const minD = (p.form === 'ronin' ? 14 : 9) + (b.bw || 26), dx = p.x - b.x;
    if (Math.abs(dx) < minD) p.x = b.x + (dx >= 0 ? minD : -minD);
  }
  p.x = clamp(p.x, 16, W - 16);
}
function land(p) {
  dust(p.x, 6); p.sq = 1; G.haz.push({ type: 'dring', x: p.x, t: 0, w: p.form === 'ronin' ? 30 : 20 });
  if (p.form === 'human') {
    if (p.st === 'jump' || p.st === 'air') { p.st = 'land'; setAnim(p, 'land'); p.vx = 0; }
  } else {
    if (p.st === 'dive') {
      shake(6); snd('boom'); burst(p.x + p.face * 10, GROUND - 4, 26, ['#bfe6ff', '#fff', '#7aa7ff'], 140, 0.6, 200, 2);
      G.haz.push({ type: 'shock', x: p.x, t: 0 }); G.stop = Math.max(G.stop, 0.06);
      for (const t of targets()) if (Math.abs(t.x - p.x) < 85) hitTarget(t, 18, p.x + Math.sign(t.x - p.x) * 24, GROUND - 30, 1);
      p.st = 'dland'; setAnim(p, 'dland');
    } else if (p.st === 'rjump') { p.st = 'idle'; setAnim(p, 'idle'); }
    p.vx = 0;
  }
}
function updateHuman(p, dt, d, grounded) {
  const free = p.st === 'idle' || p.st === 'walk';
  if (free) {
    if (press.j && grounded) { press.j = 0; p.st = 'jump'; p.vz = 340; p.z = 0.01; p.airUsed = 0; setAnim(p, 'up'); snd('jump'); dust(p.x, 5); p.vx = d * SPEED.human; return; }
    if (press.a) { press.a = 0; startHumanAttack(p, 0); return; }
    if (press.s && p.cd <= 0) { press.s = 0; const dd = dirInput(); if (dd) p.face = dd; else faceFoe(p); p.st = 'special'; setAnim(p, 'kick'); p.cd = 3.6; p.vx = 0; snd('jump'); return; }
    if (press.w && p.meter >= 100) { press.w = 0; startTransform(p); return; }
    p.vx += (d * SPEED.human - p.vx) * Math.min(1, dt * 16);
    if (d) { p.face = d; if (p.st !== 'walk') { p.st = 'walk'; setAnim(p, 'walk'); } }
    else { if (p.st !== 'idle') { p.st = 'idle'; setAnim(p, 'idle'); } }
    const pa = p.ai; stepAnim(p, dt); if (p.anim === 'walk' && pa !== p.ai && p.ai % 2 === 1) snd('step');
    return;
  }
  if (p.st === 'jump' || p.st === 'air') {
    p.vx = d * SPEED.human * 0.95; if (d) p.face = d;
    if (p.st === 'jump') {
      if (press.a && !p.airUsed) { press.a = 0; p.airUsed = 1; p.st = 'air'; setAnim(p, 'air'); snd('swing'); }
      else setAnimIf(p, p.vz > 120 ? 'up' : p.vz > -120 ? 'top' : 'fall');
    } else {
      const done = stepAnim(p, dt); doHits(p);
      if (done) { p.st = 'jump'; }
    }
    return;
  }
  if (p.st === 'land') { p.vx = 0; if (stepAnim(p, dt)) { p.st = 'idle'; setAnim(p, 'idle'); } if (press.a) { press.a = 0; startHumanAttack(p, 0); } return; }
  if (p.st === 'attack') {
    p.vx = 0;
    const A = HUMAN[p.anim];
    const done = stepAnim(p, dt); doHits(p);
    if (press.a && p.ai >= A.f.length - 2 && p.combo < 2) { press.a = 0; startHumanAttack(p, p.combo + 1); return; }
    if (press.s && p.cd <= 0 && p.ai >= 2) { press.s = 0; p.st = 'special'; setAnim(p, 'kick'); p.cd = 3.6; return; }
    if (press.w && p.meter >= 100 && p.ai >= 2) { press.w = 0; startTransform(p); return; }
    if (done) { p.st = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (p.st === 'special') {
    p.vx = 0; p.inv = Math.max(p.inv, p.ai >= 3 && p.ai < 14 ? 0.05 : 0);
    if (p.ai === 1 && p.at < 20) snd('whoosh');
    const done = stepAnim(p, dt); doHits(p);
    if (done) { p.st = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (p.st === 'hurt') {
    p.vx = 0; p.t += dt;
    const k = p.t, env = k < 0.05 ? k / 0.05 : Math.max(0, 1 - (k - 0.05) / 0.32);
    p.rot = p.hdir * 0.22 * env * env * (3 - 2 * env);
    if (stepAnim(p, dt)) { p.st = 'idle'; setAnim(p, 'idle'); p.rot = 0; }
    return;
  }
  if (p.st === 'transform') { tickTransform(p, dt); return; }
}
function setAnimIf(p, a) { if (p.anim !== a) setAnim(p, a); }

/* sprite rect of the detective's current frame in world space */
function detRect(p, anim, ai) {
  const A = HUMAN[anim || p.anim], f = A.f[ai == null ? p.ai : ai], m = META[f];
  let left, bottom = GROUND - p.z;
  if (A.m === 'abs') { left = p.face > 0 ? p.x + (m[6] - ORIGIN) : p.x - (m[6] + m[2] - ORIGIN); bottom -= m[5]; }
  else left = p.face > 0 ? p.x - m[4] : p.x - (m[2] - m[4]);
  return { left: SP(left), top: SP(bottom - m[3]), w: m[2], h: m[3], f, m };
}
function doHits(p) {
  const A = HUMAN[p.anim], h = A.hit && A.hit[p.ai];
  if (!h || p.hits[p.ai]) return;
  p.hits[p.ai] = 1;
  if (p.anim === 'kick') trail(p, { a0: p.ai % 2 ? -2.6 : 2.6, a1: p.ai % 2 ? 0.6 : -0.6, r: 34, w: 9, oy: -36 + (p.z ? 0 : 0), ox: 8, dur: 0.18, cold: '#4fd0c8' });
  else if (p.anim === 'cross') trail(p, { a0: -0.9, a1: 0.25, r: 30, w: 7, oy: -44, ox: 4, dur: 0.15, cold: '#4fd0c8', sy: 0.6 });
  else if (p.anim === 'air') trail(p, { a0: -1.8, a1: 1.0, r: 34, w: 9, oy: -38, ox: 6, dur: 0.18, cold: '#4fd0c8' });
  const r = detRect(p);
  const front = p.face > 0 ? r.left + r.w + 4 : r.left - 4;
  const box = { x0: Math.min(p.x, front), x1: Math.max(p.x, front), y0: r.top, y1: r.top + r.h + 6 };
  let any = 0;
  for (const t of targets()) {
    if (overlap(box, t.box())) {
      any = 1;
      hitTarget(t, h.dmg, p.face > 0 ? Math.min(front, t.x - 8) : Math.max(front, t.x + 8), r.top + 18 + Math.random() * 14, h.heavy, p.face);
    }
  }
  if (any && h.heavy) p.kb = -p.face * 30;
}

/* ---------- Moon Ronin form ---------- */
function RA(k, f, d, o) { return Object.assign({ k, f, d: Array.isArray(d) ? d : f.map(() => d) }, o || {}); }
const RONIN = {
  idle: RA('idle', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 90, { loop: 1 }),
  walk: RA('idle', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 55, { loop: 1 }),
  enter: RA('enter', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22], 46),
  exit: RA('exit', [0, 1, 2, 3], 110),
  rise: RA('rise', [0, 2, 6, 8, 12, 14, 15, 16], [40, 45, 45, 45, 40, 45, 80, 110], { hit: { 5: { dmg: 9, reach: 96, top: 120 } }, mv: { 4: 120, 5: 90 } }),
  kick: RA('kick', [1, 2, 3, 4, 5, 7, 9, 10], [40, 40, 50, 60, 60, 60, 60, 80], { hit: { 3: { dmg: 8, reach: 70, top: 90 } }, mv: { 2: 160, 3: 120 } }),
  over: RA('over', [0, 4, 6, 8, 10, 12, 15, 18, 19, 20, 21, 22], [40, 40, 40, 40, 45, 45, 45, 50, 40, 50, 90, 130], { hit: { 9: { dmg: 16, reach: 112, top: 140, heavy: 1, fx: 'slash' } }, mv: { 9: 140 }, armor: 1 }),
  cutter: RA('cutter', [0, 2, 4, 6, 8, 10, 12, 15, 17, 18, 19, 20, 21, 22, 24, 26, 27], [40, 40, 40, 40, 50, 60, 80, 50, 45, 50, 50, 55, 60, 70, 70, 80, 100], { hit: { 9: { dmg: 22, reach: 120, top: 110, heavy: 1, fx: 'wave' } }, mv: { 9: 320, 10: 220, 11: 120 }, armor: 1 }),
  seal: RA('seal', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 60),
  spin: RA('flip', [2, 3, 4, 5, 6, 7], 70, { loop: 1 }),
  fall: RA('flip', [8], 999, { loop: 1 }),
  dive: RA('flip', [9, 10], [60, 999], { loop: 0 }),
  dland: RA('flip', [11, 12, 13, 14, 15, 16], [60, 70, 60, 60, 60, 80]),
  dodge: RA('kick', [1, 2, 2], [60, 100, 200]),
  hurt: RA('idle', [0], 999, { loop: 1 }),
};
function roninM(p, anim, ai) { const A = RONIN[anim || p.anim]; return FR('ronin', A.k, A.f[ai == null ? p.ai : ai]); }
function setUI(form) {
  const r = form === 'ronin';
  $('pname').textContent = r ? 'Moon Ronin' : 'Detective'; $('bS').textContent = r ? 'CUTTER' : 'KICK'; $('bW').textContent = r ? 'SEAL' : 'MOON';
}
function startTransform(p) {
  p.st = 'transform'; p.t = 0; p.vx = 0; p.kb = 0; p.inv = 2.0; p.z = 0; p.vz = 0; p.rot = 0;
  G.slow = 0.35; snd('transform'); banner('MOON RONIN', 'the blade answers the moon', 1.8);
}
function tickTransform(p, dt) {
  p.t += dt; G.moonFlare = Math.min(1, G.moonFlare + dt * 2);
  for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = rnd(30, 60); part(p.x + Math.cos(a) * r, GROUND - 50 + Math.sin(a) * r, -Math.cos(a) * r * 2, -Math.sin(a) * r * 2, 0.45, Math.random() < .5 ? '#fff6cf' : '#bfe6ff', 1, 0, 1); }
  if (p.form === 'human') {
    if (p.t > 0.5) {
      p.form = 'ronin'; p.t = 0; setAnim(p, 'enter'); G.flash = 0.8; G.flashC = '#e8f1ff'; shake(6); snd('howl'); buzz(60);
      burst(p.x, GROUND - 60, 60, ['#fff', '#fff6cf', '#bfe6ff', '#6fa0ff'], 180, 0.9, 60, 2);
      G.haz.push({ type: 'ring', x: p.x, y: GROUND - 60, t: 0 }, { type: 'beam', x: p.x, t: 0 }, { type: 'dring', x: p.x, t: 0, w: 60 }); setUI('ronin'); punch(0.06, p.x, GROUND - 60);
    }
    return;
  }
  if (p.ai === 14 && p.at < 20) snd('slash');
  if (stepAnim(p, dt)) { p.st = 'idle'; setAnim(p, 'idle'); G.slow = 1; p.cd = 0; p.hcd = 0; }
}
function revert(p) {
  p.st = 'revert'; p.t = 0; setAnim(p, 'exit'); p.vx = 0; p.inv = 0.8;
}
function finishRevert(p) {
  p.form = 'human'; p.st = 'idle'; setAnim(p, 'idle'); p.rot = 0; p.sx = p.sy = 1; p.inv = 0.8;
  burst(p.x, GROUND - 40, 40, ['#5b6488', '#8a93b8', '#c7cde6'], 90, 0.8, -30, 2);
  setUI('human'); p.cd = 0.5; G.moonFlare = 0; p.wt = 0.5;
}
function startRonin(p, anim) {
  const d = dirInput(); if (d) p.face = d; else faceFoe(p);
  p.st = 'ratk'; setAnim(p, anim); p.vx = 0; snd('swing');
}
function doHitsR(p) {
  const A = RONIN[p.anim], h = A.hit && A.hit[p.ai];
  if (!h || p.hits[p.ai]) return;
  p.hits[p.ai] = 1; snd(h.heavy ? 'slash' : 'swing');
  const box = { x0: Math.min(p.x - p.face * 10, p.x + p.face * h.reach), x1: Math.max(p.x - p.face * 10, p.x + p.face * h.reach), y0: GROUND - p.z - h.top, y1: GROUND - p.z + 4 };
  let any = 0;
  for (const t of targets()) if (overlap(box, t.box())) { any = 1; hitTarget(t, h.dmg, t.x - p.face * 12, GROUND - Math.min(70, t.h * 0.6) + rnd(-10, 10), h.heavy, p.face); }
  const TR = {
    rise: { a0: 2.4, a1: -1.05, r: 62, w: 18, oy: -58 },
    kick: { a0: 1.3, a1: -0.5, r: 44, w: 12, oy: -52, ox: 10, dur: 0.2 },
    over: { a0: -2.4, a1: 1.0, r: 78, w: 24, oy: -66, dur: 0.32 },
    cutter: { a0: -2.8, a1: 0.5, r: 128, w: 22, oy: -38, ox: 26, sy: 0.32, dur: 0.34 },
  }[p.anim];
  if (TR) trail(p, TR);
  if (h.heavy) { punch(0.045, p.x + p.face * 40, GROUND - 60); G.haz.push({ type: 'glow', x: p.x + p.face * 40, y: GROUND - p.z - 55, t: 0, r: 90, c: '200,225,255' }); }
  if (p.anim === 'cutter') for (let i = 0; i < 10; i++) part(p.x + p.face * rnd(0, 120), GROUND - rnd(10, 80), p.face * rnd(200, 420), 0, rnd(0.12, 0.25), '#e8f4ff', 1, 0, 1);
  if (h.fx === 'wave') { G.proj.push({ type: 'moonwave', x: p.x + p.face * 30, y: GROUND - p.z - 50, vx: p.face * 340, vy: 0, dmg: 18, life: 2, hit: {} }); shake(4); }
  if (any && h.heavy) p.kb = -p.face * 20;
}
function updateRonin(p, dt, d, grounded) {
  p.t += dt;
  if (Math.random() < dt * 22) part(p.x + rnd(-16, 16), GROUND - p.z - rnd(10, 90), rnd(-6, 6), rnd(-40, -15), rnd(0.5, 1.1), Math.random() < 0.6 ? '#cfe6ff' : '#fff6cf', 1, -10, 1);
  const free = p.st === 'idle' || p.st === 'walk';
  if (p.st === 'transform') { tickTransform(p, dt); return; }
  if (p.st === 'revert') { if (stepAnim(p, dt)) finishRevert(p); return; }
  if (free) {
    if (press.j && grounded) { press.j = 0; p.st = 'rjump'; p.vz = 330; p.z = 0.01; setAnim(p, 'spin'); snd('jump'); dust(p.x, 8); p.vx = d * SPEED.ronin; return; }
    if (press.a) { press.a = 0; p.combo = 0; startRonin(p, 'rise'); return; }
    if (press.s && p.cd <= 0) { press.s = 0; startRonin(p, 'cutter'); p.cd = 2.2; return; }
    if (press.w && p.hcd <= 0) { press.w = 0; p.st = 'seal'; setAnim(p, 'seal'); p.hcd = 9; p.didSeal = 0; snd('howl'); return; }
    p.vx += (d * SPEED.ronin - p.vx) * Math.min(1, dt * 12);
    if (d) { p.face = d; if (p.st !== 'walk') { p.st = 'walk'; setAnim(p, 'walk'); } if (Math.random() < 0.25) part(p.x - d * 8, GROUND - 1, -d * rnd(10, 40), rnd(-20, -5), 0.3, '#9aa6c8', 1, 30); }
    else if (p.st !== 'idle') { p.st = 'idle'; setAnim(p, 'idle'); }
    stepAnim(p, dt);
    return;
  }
  if (p.st === 'rjump') {
    p.vx = d * SPEED.ronin; if (d) p.face = d;
    setAnimIf(p, p.vz > -60 ? 'spin' : 'fall'); stepAnim(p, dt);
    if (press.a) { press.a = 0; p.st = 'dive'; setAnim(p, 'dive'); p.vz = -560; p.vx = p.face * 60; snd('slash'); }
    return;
  }
  if (p.st === 'dive') { stepAnim(p, dt); if (((p.t * 60) | 0) % 2 === 0) G.ghosts.push({ key: 'ronin', m: roninM(p), x: p.x, z: p.z, face: p.face, t: 0 }); return; }
  if (p.st === 'dland') { p.vx = 0; if (stepAnim(p, dt)) { p.st = 'idle'; setAnim(p, 'idle'); } return; }
  if (p.st === 'ratk') {
    const A = RONIN[p.anim];
    p.vx = (A.mv && A.mv[p.ai] || 0) * p.face;
    if (A.armor && p.ai >= 4) p.inv = Math.max(p.inv, 0.04);
    const done = stepAnim(p, dt); doHitsR(p);
    const chain = { rise: 'kick', kick: 'over' }[p.anim];
    if (press.a && chain && p.ai >= A.f.length - 3) { press.a = 0; startRonin(p, chain); return; }
    if (press.s && p.cd <= 0 && p.anim !== 'cutter' && p.ai >= 3) { press.s = 0; startRonin(p, 'cutter'); p.cd = 2.2; return; }
    if (done) { p.st = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (p.st === 'seal') {
    p.vx = 0; const done = stepAnim(p, dt);
    if (p.ai >= 3 && !p.didSeal) {
      p.didSeal = 1; G.haz.push({ type: 'ring', x: p.x + p.face * 12, y: GROUND - 70, t: 0 }); shake(4); G.flash = 0.25; G.flashC = '#e8f1ff';
      p.hp = Math.min(p.max, p.hp + 14); num(p.x, GROUND - 130, '+14', '#9dffb0');
      G.proj = G.proj.filter(o => o.type === 'moonwave' || Math.hypot(o.x - p.x, o.y - (GROUND - 60)) > 140);
      G.haz = G.haz.filter(h => !(h.type === 'drop' && Math.abs(h.x - p.x) < 140));
      for (const t of targets()) if (Math.abs(t.x - p.x) < 130) { hitTarget(t, 10, t.x, GROUND - 60, 1, p.face); if (t.interrupt) t.interrupt(); }
    }
    if (done) { p.st = 'idle'; setAnim(p, 'idle'); }
    return;
  }
  if (p.st === 'hurt') { p.vx = 0; if (p.t > 0.22) { p.st = 'idle'; setAnim(p, 'idle'); } }
}

/* ---------- damage ---------- */
function addCombo(n) {
  G.combo += n; G.comboT = 2.4; G.maxCombo = Math.max(G.maxCombo, G.combo);
}
function hitTarget(t, dmg, x, y, heavy, dir) {
  if (!t.alive()) return;
  const p = G.p;
  if (p.form === 'ronin') dmg = Math.round(dmg * 1.15);
  const crit = G.combo >= 10 && Math.random() < 0.18;
  if (crit) dmg = Math.round(dmg * 1.5);
  dmg = t.damage(dmg, heavy, dir || (t.x > p.x ? 1 : -1));
  if (dmg <= 0) return;
  G.stop = Math.max(G.stop, heavy || crit ? 0.1 : 0.05); shake(heavy ? 4 : 2);
  snd(heavy ? 'heavy' : 'hit');
  const col = HITC[t.col] || HITC.blue, sd = dir || (t.x > p.x ? 1 : -1);
  spray(x, y, sd, heavy ? 12 : 7, col, heavy ? 220 : 160);
  const rays = []; for (let i = 0, n = heavy || crit ? 9 : 5; i < n; i++) rays.push([(sd > 0 ? 0 : Math.PI) + rnd(-1.4, 1.4), rnd(0.6, 1.2)]);
  G.haz.push({ type: 'spark', x, y, t: 0, big: heavy || crit, c: col[1], c2: col[2], rays });
  G.kx = sd * (heavy ? 3 : 1.5); buzz(heavy ? 24 : 9);
  if (heavy || crit) punch(0.03, x, y);
  if (p.form === 'ronin' && p.st !== 'revert') p.meter = Math.min(100, p.meter + (heavy ? 2.5 : 1.2));
  num(x + rnd(-6, 6), y - 10, crit ? dmg + '!' : dmg, crit ? '#ffcf5a' : heavy ? '#fff6cf' : '#ffffff', crit);
  addCombo(1); G.score += dmg * (1 + Math.min(G.combo, 50) / 10);
  if (p.form === 'human') p.meter = Math.min(100, p.meter + dmg * 1.5);
}
function hurtPlayer(dmg, fromX, src) {
  const p = G.p; if (!p || p.dead || G.mode !== 'play') return false;
  if (p.inv > 0) {
    if (p.st === 'dodge' && p.perfectOk && p.t < 0.2) perfectDodge(p);
    return false;
  }
  if (p.form === 'ronin') dmg = Math.round(dmg * 0.55);
  p.hp -= dmg; G.hitsTaken++; p.flash = 1; shake(5); snd('hurt'); G.stop = 0.06; buzz(40);
  if (G.combo >= 5) num(p.x, GROUND - p.z - 100, 'combo lost', '#8f9cc8');
  G.combo = 0; G.comboT = 0;
  num(p.x, GROUND - p.z - 80, dmg, '#ff7a8a');
  burst(p.x, GROUND - p.z - 40, 10, ['#ff7a8a', '#fff', '#bfe6ff'], 90, 0.4, 150, 1);
  if (p.form === 'human') {
    p.meter = Math.min(100, p.meter + dmg * 0.9);
    p.inv = 1.0; p.hdir = p.x >= fromX ? 1 : -1; p.kb = p.hdir * 190; p.hurtT = 0;
    if (p.st !== 'transform') { p.st = 'hurt'; p.t = 0; setAnim(p, 'hurt'); p.z = 0; p.vz = 0; dust(p.x, 4); }
  } else { p.inv = 0.6; p.hdir = p.x >= fromX ? 1 : -1; p.kb = p.hdir * 60; p.hurtT = 0; p.rot = p.hdir * 0.08; }
  if (p.hp <= 0) { p.hp = 0; p.dead = 1; p.t = 0; G.slow = 0.35; snd('lose'); setTimeout(() => endChapter(false), 1600); }
  return true;
}
function perfectDodge(p) {
  p.perfectOk = 0; p.inv = Math.max(p.inv, 0.5);
  G.slow = 0.25; snd('perfect'); G.flash = 0.25; G.flashC = '#bfe6ff';
  num(p.x, GROUND - p.z - 90, 'PERFECT', '#bfe6ff', 1);
  p.meter = Math.min(100, p.meter + (p.form === 'human' ? 18 : 8));
  p.cd = Math.min(p.cd, 0); addCombo(2); G.score += 150;
}
