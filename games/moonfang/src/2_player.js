
/* ---------- game state ---------- */
const G = { mode: 'menu', stage: 0, t: 0, shake: 0, stop: 0, flash: 0, flashC: '#fff', parts: [], nums: [], proj: [], haz: [], mobs: [], ghosts: [], banner: null, slow: 1, bg: null, moonFlare: 0, time: 0, hitsTaken: 0, combo: 0, comboT: 0, maxCombo: 0, score: 0, run: null };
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
  hurt: { f: [14], d: [280], m: 'head' },
  dodge: { f: [34], d: [999], loop: 1, m: 'head' },
};

function newPlayer(keep) {
  const p = { x: 90, z: 0, vz: 0, vx: 0, kb: 0, face: 1, hp: 100, max: 100, form: 'human', meter: 0, st: 'idle', anim: 'idle', ai: 0, at: 0, hits: {}, inv: 0, cd: 0, hcd: 0, dcd: 0, combo: 0, t: 0, airUsed: 0, ang: 0, flash: 0, sx: 1, sy: 1, dead: 0 };
  if (keep) { p.hp = keep.hp; p.meter = keep.meter; }
  return p;
}
function setAnim(p, a) { p.anim = a; p.ai = 0; p.at = 0; p.hits = {}; }
function stepAnim(p, dt) {
  const A = HUMAN[p.anim]; p.at += dt * 1000;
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
function banner(text, sub, dur = 2.2, col) { G.banner = { text, sub, t: 0, dur, col }; }
function dust(x, n) { for (let i = 0; i < n; i++) part(x + rnd(-8, 8), GROUND - 1, rnd(-40, 40), rnd(-30, -5), rnd(0.2, 0.45), '#8a8aa8', 1, 40); }
const PAL = {
  blue: ['#1d3cff', '#3d8bff', '#8fd0ff', '#e8f6ff'],
  fire: ['#b3200c', '#ff5a1a', '#ffb23d', '#fff2b0'],
  purple: ['#4a1d8f', '#8a3dff', '#c99bff', '#f3e8ff'],
};
const HITC = { blue: ['#ffffff', '#bfe6ff', '#4d9dff'], fire: ['#fff2b0', '#ffb23d', '#ff5a1a'], purple: ['#fff', '#e2c8ff', '#9a5cff'], steel: ['#fff', '#ffe9b0', '#ff9a6a'] };

/* ---------- player ---------- */
function pBox(p) { return p.form === 'wolf' ? { x0: p.x - 16, x1: p.x + 16, y0: GROUND - p.z - 108, y1: GROUND - p.z } : { x0: p.x - 9, x1: p.x + 9, y0: GROUND - p.z - 62, y1: GROUND - p.z }; }
function overlap(a, b) { return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0; }
const SPEED = { human: 104, wolf: 88 };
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
  p.st = 'dodge'; p.t = 0; p.ddir = dir; p.inv = Math.max(p.inv, 0.32); p.dcd = 0.55; p.perfectOk = 1;
  if (p.form === 'human') setAnim(p, 'dodge');
  snd('dodge'); dust(p.x, 6);
}
function tickDodge(p, dt) {
  p.t += dt;
  const k = p.t / 0.26;
  p.vx = p.ddir * (p.form === 'wolf' ? 300 : 340) * (1 - k * 0.7);
  if (((p.t * 60) | 0) % 2 === 0) G.ghosts.push({ x: p.x, z: p.z, face: p.face, form: p.form, anim: p.anim, ai: p.ai, t: 0, ang: p.ang });
  if (p.t > 0.26) { p.st = 'idle'; p.vx = 0; if (p.form === 'human') setAnim(p, 'idle'); }
}
function updatePlayer(p, dt) {
  p.inv -= dt; p.cd -= dt; p.hcd -= dt; p.dcd -= dt; p.flash = Math.max(0, p.flash - dt * 6);
  for (const k in press) press[k] = Math.max(0, press[k] - dt);
  if (p.dead) { p.t += dt; p.ang = Math.min(1.45, p.t * 3.5); return; }
  if (p.form === 'wolf' && p.st !== 'transform') {
    p.meter -= dt * 100 / 16;
    if (p.meter <= 0) { p.meter = 0; revert(p); }
  }
  const d = dirInput(), grounded = p.z <= 0;
  if (press.d && p.dcd <= 0 && grounded && p.st !== 'transform' && p.st !== 'dodge' && !(p.st === 'special' && p.ai >= 3 && p.ai < 14)) { press.d = 0; startDodge(p); }
  if (p.st === 'dodge') tickDodge(p, dt);
  else if (p.form === 'human') updateHuman(p, dt, d, grounded); else updateWolf(p, dt, d, grounded);
  if (p.st !== 'transform') {
    p.x += (p.vx + p.kb) * dt; p.kb *= Math.pow(0.002, dt);
    if (p.z > 0 || p.vz > 0) { p.vz -= 950 * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; land(p); } }
  }
  p.x = clamp(p.x, 16, W - 16);
  // bodies push (not while dodging: you dash through)
  const b = G.boss;
  if (b && b.alpha > 0.5 && b.st !== 'dying' && p.st !== 'dodge' && p.z < 70 && (b.z || 0) < 40 && b.solid !== false) {
    const minD = (p.form === 'wolf' ? 16 : 9) + (b.bw || 26), dx = p.x - b.x;
    if (Math.abs(dx) < minD) p.x = b.x + (dx >= 0 ? minD : -minD);
  }
  p.x = clamp(p.x, 16, W - 16);
}
function land(p) {
  dust(p.x, 6);
  if (p.form === 'human') {
    if (p.st === 'jump' || p.st === 'air') { p.st = 'land'; setAnim(p, 'land'); p.vx = 0; }
  } else {
    if (p.st === 'plunge') {
      shake(5); snd('boom'); burst(p.x + p.face * 10, GROUND - 4, 26, ['#bfe6ff', '#fff', '#7aa7ff'], 140, 0.6, 200, 2);
      G.haz.push({ type: 'shock', x: p.x, t: 0 });
      for (const t of targets()) if (Math.abs(t.x - p.x) < 80) hitTarget(t, 18, p.x + Math.sign(t.x - p.x) * 24, GROUND - 30, 1);
      p.st = 'wland'; p.t = 0;
    } else { p.st = 'idle'; }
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
    p.vx = d * SPEED.human;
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
  if (p.st === 'hurt') { p.vx = 0; if (stepAnim(p, dt)) { p.st = 'idle'; setAnim(p, 'idle'); } return; }
  if (p.st === 'transform') { tickTransform(p, dt); return; }
}
function setAnimIf(p, a) { if (p.anim !== a) setAnim(p, a); }

/* sprite rect of the detective's current frame in world space */
function detRect(p, anim, ai) {
  const A = HUMAN[anim || p.anim], f = A.f[ai == null ? p.ai : ai], m = META[f];
  let left, bottom = GROUND - p.z;
  if (A.m === 'abs') { left = p.face > 0 ? p.x + (m[6] - ORIGIN) : p.x - (m[6] + m[2] - ORIGIN); bottom -= m[5]; }
  else left = p.face > 0 ? p.x - m[4] : p.x - (m[2] - m[4]);
  return { left: Math.round(left), top: Math.round(bottom - m[3]), w: m[2], h: m[3], f, m };
}
function doHits(p) {
  const A = HUMAN[p.anim], h = A.hit && A.hit[p.ai];
  if (!h || p.hits[p.ai]) return;
  p.hits[p.ai] = 1;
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

/* ---------- wolf ---------- */
function startTransform(p) {
  p.st = 'transform'; p.t = 0; p.vx = 0; p.inv = 1.4; p.z = 0; p.vz = 0;
  G.slow = 0.15; snd('transform'); banner('MOONFANG', 'the curse awakens', 1.6);
}
function tickTransform(p, dt) {
  p.t += dt; G.moonFlare = Math.min(1, G.moonFlare + dt * 2);
  for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = rnd(30, 60); part(p.x + Math.cos(a) * r, GROUND - 40 + Math.sin(a) * r, -Math.cos(a) * r * 2, -Math.sin(a) * r * 2, 0.45, Math.random() < .5 ? '#fff6cf' : '#bfe6ff', 1, 0, 1); }
  if (p.form === 'human' && p.t > 0.6) {
    p.form = 'wolf'; G.flash = 0.9; G.flashC = '#e8f1ff'; shake(6); snd('howl'); buzz(60);
    burst(p.x, GROUND - 50, 60, ['#fff', '#fff6cf', '#bfe6ff', '#6fa0ff'], 180, 0.9, 60, 2);
    $('pname').textContent = 'Wolf knight'; $('bS').textContent = 'WAVE'; $('bW').textContent = 'HOWL';
  }
  if (p.t > 1.1) { p.st = 'idle'; G.slow = 1; p.cd = 0; p.hcd = 0; p.sy = 1; }
}
function revert(p) {
  p.form = 'human'; p.st = 'idle'; setAnim(p, 'idle'); p.ang = 0; p.sx = p.sy = 1; p.inv = 0.8;
  burst(p.x, GROUND - 40, 40, ['#5b6488', '#8a93b8', '#c7cde6'], 90, 0.8, -30, 2);
  $('pname').textContent = 'Detective'; $('bS').textContent = 'KICK'; $('bW').textContent = 'WOLF'; p.cd = 0.5;
  G.moonFlare = 0;
}
function updateWolf(p, dt, d, grounded) {
  p.t += dt;
  const free = p.st === 'idle' || p.st === 'walk';
  if (p.st === 'transform') { tickTransform(p, dt); return; }
  if (free) {
    p.ang = lerp(p.ang, d * 0.04, 0.2); p.sy = 1 + Math.sin(G.t * 3) * 0.012; p.sx = 1;
    if (press.j && grounded) { press.j = 0; p.st = 'wjump'; p.vz = 320; p.z = 0.01; snd('jump'); dust(p.x, 8); return; }
    if (press.a) { press.a = 0; startCleave(p, 0); return; }
    if (press.s && p.cd <= 0) { press.s = 0; startCleave(p, 2); p.cd = 2.0; return; }
    if (press.w && p.hcd <= 0) { press.w = 0; p.st = 'howl'; p.t = 0; p.hcd = 9; snd('howl'); return; }
    p.vx = d * SPEED.wolf; if (d) p.face = d;
    p.st = d ? 'walk' : 'idle';
    return;
  }
  if (p.st === 'wjump') {
    p.vx = d * SPEED.wolf; if (d) p.face = d; p.ang = lerp(p.ang, -0.08 * Math.sign(p.vz), 0.2);
    if (press.a) { press.a = 0; p.st = 'plunge'; p.vz = -520; p.ang = 0.25; snd('slash'); }
    return;
  }
  if (p.st === 'plunge') { p.vx = 0; return; }
  if (p.st === 'wland') { p.vx = 0; p.ang = lerp(p.ang, 0, 0.3); if (p.t > 0.25) p.st = 'idle'; return; }
  if (p.st === 'cleave') {
    const T = p.t;
    const wind = 0.14, sw = 0.24, end = p.kind === 2 ? 0.6 : 0.46;
    if (T < wind) { p.ang = lerp(0, -0.16, T / wind); p.vx = 0; }
    else if (T < sw) { p.ang = lerp(-0.16, 0.24, (T - wind) / (sw - wind)); p.vx = p.face * 150; }
    else { p.ang = lerp(0.24, 0, Math.min(1, (T - sw) / (end - sw))); p.vx = 0; }
    if (T >= wind && !p.didHit) {
      p.didHit = 1; snd('slash'); G.haz.push({ type: 'slash', x: p.x, z: p.z, face: p.face, t: 0, up: p.kind === 1 });
      const box = { x0: Math.min(p.x, p.x + p.face * 92), x1: Math.max(p.x, p.x + p.face * 92), y0: GROUND - p.z - 125, y1: GROUND - p.z };
      for (const t of targets()) if (overlap(box, t.box())) hitTarget(t, p.kind === 1 ? 15 : 13, t.x - p.face * 14, GROUND - Math.min(70, t.h * 0.6) + rnd(-10, 10), 1, p.face);
      if (p.kind === 2) G.proj.push({ type: 'moonwave', x: p.x + p.face * 30, y: GROUND - p.z - 58, vx: p.face * 330, vy: 0, dmg: 18, life: 2, hit: {} });
    }
    if (press.a && T > sw + 0.04 && p.kind < 2) { press.a = 0; startCleave(p, p.kind ? 0 : 1); return; }
    if (T > end) { p.st = 'idle'; }
    return;
  }
  if (p.st === 'howl') {
    p.vx = 0; p.ang = lerp(p.ang, -0.12, 0.3); p.sy = 1.05;
    if (p.t > 0.15 && !p.didHowl) {
      p.didHowl = 1; G.haz.push({ type: 'ring', x: p.x + p.face * 12, y: GROUND - 100, t: 0 }); shake(4);
      p.hp = Math.min(p.max, p.hp + 14); num(p.x, GROUND - 120, '+14', '#9dffb0');
      G.proj = G.proj.filter(o => o.type === 'moonwave' || Math.hypot(o.x - p.x, o.y - (GROUND - 60)) > 140);
      G.haz = G.haz.filter(h => !(h.type === 'drop' && Math.abs(h.x - p.x) < 140));
      for (const t of targets()) if (Math.abs(t.x - p.x) < 130) { hitTarget(t, 10, t.x, GROUND - 60, 1, p.face); if (t.interrupt) t.interrupt(); }
    }
    if (p.t > 0.8) { p.st = 'idle'; p.didHowl = 0; p.sy = 1; }
  }
}
function startCleave(p, kind) {
  const d = dirInput(); if (d) p.face = d; else faceFoe(p);
  p.st = 'cleave'; p.kind = kind; p.t = 0; p.didHit = 0;
}

/* ---------- damage ---------- */
function addCombo(n) {
  G.combo += n; G.comboT = 2.4; G.maxCombo = Math.max(G.maxCombo, G.combo);
}
function hitTarget(t, dmg, x, y, heavy, dir) {
  if (!t.alive()) return;
  const p = G.p;
  if (p.form === 'wolf') dmg = Math.round(dmg * 1.15);
  const crit = G.combo >= 10 && Math.random() < 0.18;
  if (crit) dmg = Math.round(dmg * 1.5);
  dmg = t.damage(dmg, heavy, dir || (t.x > p.x ? 1 : -1));
  if (dmg <= 0) return;
  G.stop = Math.max(G.stop, heavy || crit ? 0.1 : 0.05); shake(heavy ? 4 : 2);
  snd(heavy ? 'heavy' : 'hit');
  const col = HITC[t.col] || HITC.blue, sd = dir || (t.x > p.x ? 1 : -1);
  spray(x, y, sd, heavy ? 12 : 7, col, heavy ? 220 : 160);
  G.haz.push({ type: 'spark', x, y, t: 0, big: heavy || crit, c: col[1] });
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
  if (p.form === 'wolf') dmg = Math.round(dmg * 0.55);
  p.hp -= dmg; G.hitsTaken++; p.flash = 1; shake(5); snd('hurt'); G.stop = 0.06; buzz(40);
  if (G.combo >= 5) num(p.x, GROUND - p.z - 100, 'combo lost', '#8f9cc8');
  G.combo = 0; G.comboT = 0;
  num(p.x, GROUND - p.z - 80, dmg, '#ff7a8a');
  burst(p.x, GROUND - p.z - 40, 10, ['#ff7a8a', '#fff', '#bfe6ff'], 90, 0.4, 150, 1);
  if (p.form === 'human') {
    p.meter = Math.min(100, p.meter + dmg * 0.9);
    p.inv = 1.0; p.kb = (p.x >= fromX ? 1 : -1) * 170;
    if (p.st !== 'transform') { p.st = 'hurt'; setAnim(p, 'hurt'); p.z = 0; p.vz = 0; }
  } else { p.inv = 0.6; p.kb = (p.x >= fromX ? 1 : -1) * 60; }
  if (p.hp <= 0) { p.hp = 0; p.dead = 1; p.t = 0; G.slow = 0.35; snd('lose'); setTimeout(() => endChapter(false), 1600); }
  return true;
}
function perfectDodge(p) {
  p.perfectOk = 0; p.inv = Math.max(p.inv, 0.5);
  G.slow = 0.25; snd('perfect'); G.flash = 0.25; G.flashC = '#bfe6ff';
  num(p.x, GROUND - p.z - 90, 'PERFECT', '#bfe6ff', 1);
  if (p.form === 'human') p.meter = Math.min(100, p.meter + 18);
  p.cd = Math.min(p.cd, 0); addCombo(2); G.score += 150;
}
