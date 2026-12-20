
/* ---------- targets (anything the player can hit) ---------- */
function targets() {
  const out = [];
  const b = G.boss; if (b && b.alive()) out.push(b);
  for (const m of G.mobs) if (m.alive()) out.push(m);
  return out;
}
function wpick(pool, last) {
  const opts = pool.filter(o => o[0] !== last && o[1] > 0), use = opts.length ? opts : pool;
  const tot = use.reduce((s, o) => s + o[1], 0);
  let r = Math.random() * tot; for (const o of use) { r -= o[1]; if (r <= 0) return o[0]; }
  return use[0][0];
}
function S(anim, idx, ms) { return idx.map((i, k) => [anim, i, Array.isArray(ms) ? ms[k] : ms]); }

/* ---------- ember imps ---------- */
function newImp(x, elite) {
  const sc = elite ? 1.55 : 1;
  const m = { kind: 'imp', x, z: 0, vz: 0, vx: 0, kb: 0, face: -1, hp: elite ? 95 : 28, sc, st: 'spawn', t: 0, fi: Math.random() * 10, flash: 0, col: 'fire', h: 44 * sc, cd: rnd(0.5, 1.2), dead: 0, elite };
  m.max = m.hp;
  m.box = () => ({ x0: m.x - 11 * m.sc, x1: m.x + 11 * m.sc, y0: GROUND - m.z - m.h, y1: GROUND - m.z });
  m.alive = () => !m.dead && m.st !== 'spawn';
  m.damage = (d, heavy, dir) => {
    m.hp -= d; m.flash = 0.12; m.kb = dir * (heavy ? 230 : 130) / m.sc;
    if ((m.st === 'tele' || m.st === 'spit') && (heavy || !m.elite)) { m.st = 'idle'; m.t = 0; m.cd = 0.6; }
    if (m.hp <= 0) killImp(m);
    return d;
  };
  m.interrupt = () => { if (!m.dead) { m.st = 'idle'; m.t = 0; m.cd = 1; } };
  burst(x, GROUND - 4, 18, PAL.fire, 90, 0.6, -40, 2); snd('fire');
  return m;
}
function killImp(m) {
  m.dead = 1; snd('pop'); shake(m.elite ? 5 : 3);
  burst(m.x, GROUND - m.z - m.h / 2, m.elite ? 40 : 22, PAL.fire, m.elite ? 160 : 110, 0.6, 60, 2);
  G.haz.push({ type: 'boomfx', x: m.x, y: GROUND - m.z - m.h / 2, t: 0, r: m.elite ? 34 : 20 });
  G.score += m.elite ? 600 : 150;
}
function updateImp(m, dt) {
  const p = G.p; m.t += dt; m.fi += dt * 14; m.flash = Math.max(0, m.flash - dt);
  m.x += m.kb * dt; m.kb *= Math.pow(0.004, dt);
  if (m.z > 0 || m.vz > 0) { m.vz -= 700 * dt; m.z += m.vz * dt; if (m.z <= 0) { m.z = 0; m.vz = 0; m.vx = 0; dust(m.x, 3); if (m.st === 'hop') { m.st = 'idle'; m.t = 0; m.cd = rnd(0.25, 0.7); } } }
  const dx = p.x - m.x, ad = Math.abs(dx);
  if (Math.random() < 0.3) part(m.x + rnd(-6, 6) * m.sc, GROUND - m.z - m.h + rnd(0, 8), rnd(-8, 8), rnd(-40, -15), 0.5, pick(PAL.fire), 1, -10, 1);
  switch (m.st) {
    case 'spawn': if (m.t > 0.6) { m.st = 'idle'; m.t = 0; } break;
    case 'idle':
      m.face = dx < 0 ? -1 : 1; m.cd -= dt;
      if (m.cd <= 0) {
        if (ad < 70 && p.z < 30) { m.st = 'tele'; m.t = 0; snd('warn'); }
        else if (Math.random() < (m.elite ? 0.55 : 0.35)) { m.st = 'spit'; m.t = 0; }
        else { m.st = 'hop'; m.t = 0; m.vz = rnd(170, 230); m.z = 0.01; m.vx = Math.sign(dx) * rnd(70, 110); }
      }
      break;
    case 'hop': m.x += m.vx * dt; break;
    case 'tele': if (m.t > (m.elite ? 0.55 : 0.45)) { m.st = 'lunge'; m.t = 0; m.vx = m.face * (m.elite ? 230 : 250); m.hit = 0; snd('whoosh'); } break;
    case 'lunge':
      m.x += m.vx * dt; if (Math.random() < 0.8) part(m.x - m.face * 8, GROUND - 10, -m.face * 30, rnd(-20, 0), 0.3, pick(PAL.fire), 2, 0, 1);
      if (!m.hit && overlap(m.box(), pBox(p))) { m.hit = 1; hurtPlayer(m.elite ? 13 : 9, m.x); }
      if (m.t > 0.35) { m.st = 'idle'; m.t = 0; m.cd = rnd(0.8, 1.3); }
      break;
    case 'spit':
      m.face = dx < 0 ? -1 : 1;
      if (m.t > 0.5 && !m.spat) {
        m.spat = 1; snd('fire');
        const n = m.elite ? 3 : 1;
        for (let i = 0; i < n; i++) { const tt = 0.85 + i * 0.12; G.proj.push({ type: 'ember', x: m.x + m.face * 10, y: GROUND - m.h * 0.7, vx: clamp((p.x - m.x) / tt + (i - 1) * 30 * (n > 1), -260, 260), vy: -230, g: 520, dmg: 8, life: 3, foe: 1 }); }
      }
      if (m.t > 0.8) { m.spat = 0; m.st = 'idle'; m.t = 0; m.cd = rnd(1.0, 1.6); }
      break;
  }
  // personal space between imps
  for (const o of G.mobs) if (o !== m && !o.dead) { const d = m.x - o.x; if (Math.abs(d) < 18) m.x += Math.sign(d || 1) * 30 * dt; }
  m.x = clamp(m.x, 14, W - 14);
}
function drawImp(m) {
  const fm = FR('imp', 'idle', ((m.fi | 0) % 10));
  const a = m.st === 'spawn' ? Math.min(1, m.t / 0.5) : 1;
  ctx.fillStyle = 'rgba(0,0,10,.35)'; ctx.beginPath(); ctx.ellipse(m.x, GROUND + 1, 12 * m.sc * (1 - Math.min(0.5, m.z / 120)), 3, 0, 0, 7); ctx.fill();
  const tele = (m.st === 'tele' || (m.st === 'spit' && m.t < 0.5)) && ((G.t * 18) | 0) % 2 ? 0.7 : 0;
  ctx.save();
  ctx.translate(m.x, GROUND - m.z); ctx.scale(m.sc, m.sc);
  const sq = m.st === 'tele' ? 1 + Math.sin(m.t * 40) * 0.05 : 1;
  ctx.scale(1, sq);
  spr('imp', fm, 0, 0, m.face, { alpha: a, white: m.flash * 7, red: tele });
  ctx.restore();
  // glow
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(m.x, GROUND - m.z - m.h * 0.6, 2, m.x, GROUND - m.z - m.h * 0.6, 26 * m.sc);
  gr.addColorStop(0, 'rgba(255,80,60,.25)'); gr.addColorStop(1, 'rgba(255,80,60,0)');
  ctx.fillStyle = gr; ctx.fillRect(m.x - 30 * m.sc, GROUND - m.z - m.h - 20, 60 * m.sc, m.h + 30);
  ctx.globalCompositeOperation = 'source-over';
  if (m.elite && m.hp < m.max) { ctx.fillStyle = '#000'; ctx.fillRect(m.x - 16, GROUND - m.z - m.h - 8, 32, 4); ctx.fillStyle = '#ff7a3a'; ctx.fillRect(m.x - 15, GROUND - m.z - m.h - 7, 30 * m.hp / m.max, 2); }
}

/* ---------- sprite-sheet bosses (Vance, Raven, Leonis) ---------- */
function play(b, seq, loop) { b.seq = seq; b.fi = 0; b.ft = 0; b.loop = loop; b.ended = false; }
function stepSeq(b, dt) {
  b.ft += dt * 1000;
  while (b.ft >= b.seq[b.fi][2]) {
    b.ft -= b.seq[b.fi][2]; b.fi++;
    if (b.fi >= b.seq.length) { if (b.loop) b.fi = 0; else { b.fi = b.seq.length - 1; b.ended = true; b.ft = 0; break; } }
  }
}
function relBox(b, h) {
  return { x0: b.face > 0 ? b.x + h[0] : b.x - h[1], x1: b.face > 0 ? b.x + h[1] : b.x - h[0], y0: GROUND - b.z + h[2], y1: GROUND - b.z + h[3] };
}
function newActor(D) {
  const b = { def: D, key: D.key, kind: 'actor', x: W - 110, z: 0, vz: 0, vx: 0, face: -1, hp: D.hp, max: D.hp, phase: 1, st: 'intro', t: 0, cd: 1.2, flash: 0, alpha: 0, bw: D.bw, h: D.bh, col: D.col, poise: 0, n: 0, last: '', solid: true, fade: 1, rot: 0 };
  b.box = () => ({ x0: b.x - b.bw, x1: b.x + b.bw, y0: GROUND - b.z - b.h, y1: GROUND - b.z });
  b.alive = () => b.st !== 'dying' && b.st !== 'intro' && b.alpha > 0.5;
  b.damage = (dmg, heavy, dir) => actorDamage(b, dmg, heavy, dir);
  b.interrupt = () => { if (b.st === 'atk' && !b.atk.armor && b.atkT < 0.6) stagger(b, b.x > G.p.x ? 1 : -1); };
  play(b, D.anims.idle, 1);
  return b;
}
function toIdleA(b, cd) { b.st = 'idle'; b.t = 0; b.cur = ''; b.solid = true; b.hold = 0; b.cd = cd != null ? cd : b.def.cd(b); play(b, b.def.anims.idle, 1); b.cur = 'idle'; }
function startAtk(b, name) {
  const A = b.def.atk[name]; b.atk = A; b.atkName = name; b.st = 'atk'; b.atkT = 0; b.fiSeen = -1; b.hitDone = {}; b.hold = 0; b.solid = !A.ghost;
  play(b, A.seq, 0); b.last = name; b.n++;
  if (A.start) A.start(b);
}
function runAtk(b, dt) {
  const A = b.atk; b.atkT += dt;
  if (!b.hold) stepSeq(b, dt);
  if (b.fi !== b.fiSeen) { b.fiSeen = b.fi; if (A.ev && A.ev[b.fi]) A.ev[b.fi](b); if (b.st !== 'atk') return; }
  if (A.move) A.move(b, dt);
  const hb = A.hits && A.hits[b.fi];
  if (hb && !b.hitDone[b.fi] && G.p && !G.p.dead) {
    if (overlap(pBox(G.p), relBox(b, hb))) { b.hitDone[b.fi] = 1; hurtPlayer(hb[4], b.x); }
  }
  if (b.ended && !b.hold && b.st === 'atk') { if (A.end) A.end(b); toIdleA(b, A.cd != null ? A.cd : b.def.cd(b)); }
}
function actorDamage(b, dmg, heavy, dir) {
  b.hp -= dmg; b.flash = 0.12; b.flinch = heavy ? 1 : 0.7; b.hdir = dir || 1;
  if (b.def.phase2 && b.phase === 1 && b.hp <= b.max / 2) b.pendingPhase = 1;
  b.poise += dmg * (heavy ? 1.5 : 1);
  if (b.hp <= 0) { b.hp = 0; killActor(b); return dmg; }
  if (b.poise >= b.def.poise && (b.st === 'idle' || (b.st === 'atk' && !b.atk.armor))) stagger(b, dir);
  return dmg;
}
function stagger(b, dir) {
  if (b.st === 'dying') return;
  if (b.atk && b.atk.end && b.st === 'atk') b.atk.end(b);
  b.poise = 0; b.st = 'hurt'; b.t = 0; b.hurtT = 0.75; b.vx = (dir || 1) * 140; b.hold = 0; b.solid = true;
  if (b.z > 0) { b.vz = Math.min(b.vz, 0); }
  play(b, b.def.anims.hurt, 0);
  num(b.x, GROUND - b.h - 16, 'BREAK', '#ffcf5a', 1); snd('clang'); G.stop = 0.12; shake(5);
}
function killActor(b) {
  if (b.atk && b.atk.end && b.st === 'atk') b.atk.end(b);
  b.st = 'dying'; b.t = 0; b.hold = 0; b.z = Math.max(0, b.z);
  play(b, b.def.anims.death, 0);
  G.haz = G.haz.filter(h => h.type === 'spark' || h.type === 'boomfx'); G.proj = G.proj.filter(o => !o.foe);
  for (const m of G.mobs) if (!m.dead) killImp(m);
  G.slow = 0.3; snd('boom'); G.flash = 0.7; G.flashC = '#fff'; shake(8); buzz(120);
  banner(b.def.short + ' DEFEATED', '', 3);
  G.score += 2000;
}
function updateActor(b, dt) {
  const p = G.p, D = b.def;
  b.t += dt; b.flash = Math.max(0, b.flash - dt); b.flinch = Math.max(0, (b.flinch || 0) - dt * 4.5); b.poise = Math.max(0, b.poise - dt * 6);
  b.landed = 0;
  if (b.z > 0 || b.vz > 0) { b.vz -= 950 * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; b.vz = 0; b.landed = 1; dust(b.x, 8); } }
  if (D.aura) D.aura(b);
  switch (b.st) {
    case 'intro':
      b.alpha = Math.min(1, b.t / 1.0); stepSeq(b, dt);
      if (Math.random() < 0.8) part(b.x + rnd(-30, 30), GROUND, rnd(-10, 10), rnd(-120, -40), 0.8, pick(PAL[D.pal]), 2, 0, 1);
      if (b.t > 1.4) toIdleA(b, 0.9);
      break;
    case 'idle': {
      b.face = p.x < b.x ? -1 : 1;
      if (b.pendingPhase) { b.pendingPhase = 0; b.phase = 2; startAtk(b, 'phase'); break; }
      const dx = p.x - b.x, ad = Math.abs(dx), sp = D.speed * (b.phase === 2 ? 1.3 : 1);
      let v = 0; if (ad > D.near[1]) v = Math.sign(dx) * sp; else if (ad < D.near[0]) v = -Math.sign(dx) * sp * 0.6;
      b.x += v * dt;
      const want = v && Math.sign(v) === b.face ? 'walk' : 'idle';
      if (b.cur !== want) { b.cur = want; play(b, D.anims[want], 1); }
      stepSeq(b, dt);
      b.cd -= dt; if (b.cd <= 0 && G.mode === 'play') startAtk(b, D.pick(b));
      break;
    }
    case 'atk': runAtk(b, dt); break;
    case 'hurt':
      stepSeq(b, dt); b.x += b.vx * dt; b.vx *= Math.pow(0.02, dt);
      if (b.t > b.hurtT && b.z <= 0) toIdleA(b, 0.25);
      break;
    case 'dying':
      stepSeq(b, dt); D.dying(b, dt);
      if (Math.random() < 0.7) part(b.x + rnd(-30, 30), GROUND - rnd(0, b.h), rnd(-15, 15), rnd(-80, -30), rnd(0.6, 1.2), pick(PAL[D.pal]), 2, -20, 1);
      if (b.t > 3.2 && G.mode === 'play') chapterClear();
      break;
  }
  b.x = clamp(b.x, 24, W - 24);
}
function drawActor(b) {
  if (b.alpha <= 0) return;
  const D = b.def, s = b.seq[b.fi], m = FR(b.key, s[0], s[1]);
  const sw = (b.bw + 14) * (1 - Math.min(0.6, b.z / 160));
  ctx.fillStyle = `rgba(0,0,10,${0.4 * b.alpha * b.fade})`; ctx.beginPath(); ctx.ellipse(b.x, GROUND + 1, sw, 4, 0, 0, 7); ctx.fill();
  if (D.under) D.under(b);
  const tele = b.st === 'atk' && b.atk.tele && b.atk.tele.includes(b.fi) ? (((G.t * 16) | 0) % 2 ? 0.42 : 0.12) : 0;
  const hk = b.st === 'hurt' ? b.t : 9, henv = hk < 0.06 ? hk / 0.06 : Math.max(0, 1 - (hk - 0.06) / 0.45);
  const fl = b.flinch || 0, sh = (hk < 0.12 ? Math.sin(G.t * 60) * 1.5 * (1 - hk / 0.12) : 0) + (b.hdir || 0) * fl * fl * 2;
  const hrot = -b.face * (0.16 * henv * henv * (3 - 2 * henv) + 0.05 * fl * fl) * (b.def.tilt == null ? 1 : b.def.tilt);
  spr(b.key, m, b.x + sh, GROUND - b.z, b.face, { alpha: b.alpha * b.fade, white: Math.min(1, b.flash * 8), red: Math.max(tele, b.phase === 2 ? 0.08 + Math.sin(G.t * 5) * 0.05 : 0), rot: (b.rot || 0) + (b.st === 'dying' ? 0 : hrot) });
  if (D.over) D.over(b);
}

/* --- Vance, the Hired Fist (the sunglasses brawler) --- */
const VANCE = {
  key: 'brawler', name: 'Vance, the Hired Fist', short: 'VANCE', hp: 600, bw: 10, bh: 60, col: 'steel', pal: 'fire', poise: 60, phase2: true,
  speed: 72, near: [28, 58],
  anims: { idle: S('all', [0, 1, 2, 1], 170), walk: S('all', [14, 15], 150), hurt: S('all', [12], 500), death: S('all', [12], 99999) },
  cd: b => b.phase === 2 ? rnd(0.3, 0.6) : rnd(0.6, 1.1),
  pick(b) {
    const ad = Math.abs(G.p.x - b.x);
    if (ad > 140) return b.phase === 2 ? wpick([['charge', 2], ['rushknee', 1]], b.last) : 'rushknee';
    const pool = [['combo', 3], ['kick', 2.2], ['rushknee', 1.2]];
    if (b.phase === 2) pool.push(['charge', 1.5], ['combo', 1]);
    return wpick(pool, b.last);
  },
  atk: {
    combo: { seq: [['all', 3, 300], ['all', 4, 90], ['all', 5, 80], ['all', 6, 70], ['all', 8, 90], ['all', 9, 180]], tele: [0],
      hits: { 1: [0, 34, -56, -26, 7], 4: [0, 38, -56, -26, 10] },
      move(b, dt) { if (b.fi >= 1 && b.fi <= 4) b.x += b.face * 70 * dt; }, ev: { 1: () => snd('swing'), 4: () => snd('swing') } },
    kick: { seq: [['all', 14, 220], ['all', 15, 140], ['all', 16, 90], ['all', 17, 170], ['all', 18, 120], ['all', 19, 160]], tele: [0, 1],
      hits: { 2: [4, 48, -62, -20, 12], 3: [4, 48, -62, -20, 12] }, ev: { 2: () => snd('whoosh') } },
    rushknee: { seq: [['all', 12, 300], ['all', 13, 90], ['all', 10, 220], ['all', 11, 180], ['all', 19, 220]], tele: [0],
      hits: { 2: [0, 26, -50, -10, 9], 3: [0, 30, -50, -10, 11] },
      move(b, dt) { if (b.fi === 2) { b.x += b.face * 270 * dt; if (Math.random() < .6) dust(b.x, 1); } }, ev: { 2: b => { snd('whoosh'); dust(b.x, 6); } } },
    charge: { seq: [['all', 13, 280], ['all', 14, 80], ['all', 15, 80], ['all', 14, 80], ['all', 15, 80], ['all', 14, 80], ['all', 15, 80], ['all', 4, 220], ['all', 5, 160]], tele: [0],
      hits: { 7: [0, 38, -56, -26, 13] },
      move(b, dt) { if (b.fi >= 1 && b.fi <= 6) { b.x += b.face * 240 * dt; if (Math.random() < .5) dust(b.x, 1); if (Math.abs(G.p.x - b.x) < 36) { b.fi = 7; b.ft = 0; } } },
      ev: { 7: () => snd('swing') } },
    phase: { seq: [['all', 12, 300], ['all', 13, 800], ['all', 0, 300]], armor: 1, cd: 0.4,
      start() { banner('VANCE GETS SERIOUS', 'he stops holding back', 1.8, '#ffcf8a'); snd('roar'); shake(4); } },
  },
  aura(b) { if (b.phase === 2 && Math.random() < 0.5) part(b.x + rnd(-10, 10), GROUND - rnd(0, 60), rnd(-10, 10), rnd(-60, -20), 0.5, pick(['#ff5a3a', '#ffb23d']), 1, 0, 1); },
  dying(b) { b.rot = Math.min(1.4, b.t * 2.5) * -b.face; b.fade = Math.max(0, 1 - (b.t - 1.4) / 1.2); },
};

/* --- Raven, the Exiled Blade (the dark swordsman) --- */
const RAVEN = {
  key: 'raven', name: 'Raven, the Exiled Blade', short: 'RAVEN', hp: 740, bw: 12, bh: 82, col: 'purple', pal: 'purple', poise: 65, phase2: true,
  speed: 92, near: [55, 105],
  anims: { idle: S('idle', [0, 1, 2, 3], 150), walk: S('run', [0, 1, 2, 3], 100), hurt: S('moves2', [7], 600), death: S('moves2', [7], 99999) },
  cd: b => b.phase === 2 ? rnd(0.35, 0.7) : rnd(0.7, 1.2),
  pick(b) {
    const ad = Math.abs(G.p.x - b.x);
    if (G.p.z > 24 && ad < 90) return 'antiair';
    const pool = [['iai', ad > 80 ? 2.5 : 0.8], ['combo', ad < 90 ? 3 : 0.5], ['crescent', 2], ['leap', ad > 70 ? 2 : 0.5], ['whirl', ad < 130 ? 1.5 : 0], ['dashpunch', ad > 60 && ad < 160 ? 1.5 : 0]];
    if (b.phase === 2) pool.push(['clones', b.n % 4 === 1 ? 4 : 1.2]);
    return wpick(pool, b.last);
  },
  atk: {
    combo: { seq: [['moves1', 0, 240], ['moves1', 1, 110], ['moves1', 0, 60], ['moves1', 2, 140], ['moves1', 4, 220], ['moves1', 0, 220]], tele: [0],
      hits: { 1: [0, 36, -72, -40, 7], 3: [0, 42, -84, -30, 8], 4: [-6, 54, -84, 0, 12] },
      move(b, dt) { if (b.fi >= 1 && b.fi <= 4) b.x += b.face * 60 * dt; },
      ev: { 1: () => snd('swing'), 3: () => snd('swing'), 4: b => { snd('slash'); G.haz.push({ type: 'arc', x: b.x + b.face * 20, y: GROUND - 44, face: b.face, t: 0, pal: 'purple', r: 42 }); } } },
    iai: { seq: [['moves2', 0, 480], ['moves2', 6, 99999], ['moves2', 1, 260], ['moves2', 7, 450]], tele: [0], ghost: 1,
      hits: { 1: [-14, 22, -80, 0, 10], 2: [-20, 58, -84, 0, 15] },
      start(b) { b.tx = clamp(G.p.x + (G.p.x > b.x ? 1 : -1) * 55, 30, W - 30); snd('warn'); },
      ev: { 1: b => { snd('whoosh'); b.face = b.tx > b.x ? 1 : -1; }, 2: b => { snd('slash'); G.haz.push({ type: 'arc', x: b.x + b.face * 16, y: GROUND - 46, face: b.face, t: 0, pal: 'purple', r: 50 }); } },
      move(b, dt) {
        if (b.fi === 0) b.tx = clamp(G.p.x + (G.p.x > b.x ? 1 : -1) * 55, 30, W - 30);
        if (b.fi === 1) {
          b.hold = 1; const d = b.tx - b.x, st = Math.sign(d) * 520 * dt;
          G.ghosts.push({ actor: b, x: b.x, z: 0, t: 0, m: FR('raven', 'moves2', 6), face: b.face, key: 'raven' });
          if (Math.abs(d) <= Math.abs(st) + 0.5) { b.x = b.tx; b.hold = 0; b.fi = 2; b.ft = 0; } else b.x += st;
        }
      },
      under(b) { if (b.fi === 0) { ctx.fillStyle = `rgba(200,120,255,${0.3 + 0.3 * (((G.t * 14) | 0) % 2)})`; ctx.fillRect(Math.min(b.x, b.tx), GROUND - 1, Math.abs(b.tx - b.x), 2); } } },
    crescent: { seq: [['moves1', 0, 320], ['moves2', 2, 340], ['moves2', 0, 260]], tele: [0],
      ev: { 1: b => { snd('slash'); G.haz.push({ type: 'gwave', x: b.x + b.face * 30, dir: b.face, sp: b.phase === 2 ? 270 : 225, t: 0, pal: 'purple', h: 28, dmg: 12 }); if (b.phase === 2) setTimeout(() => { if (G.boss === b && b.st !== 'dying' && G.mode === 'play') G.haz.push({ type: 'gwave', x: b.x + b.face * 30, dir: b.face, sp: 200, t: 0, pal: 'purple', h: 22, dmg: 10 }); }, 420); } } },
    leap: { seq: [['moves2', 0, 220], ['moves2', 3, 99999], ['moves1', 6, 460], ['moves1', 0, 220]], tele: [0],
      hits: { 1: [-16, 16, -90, 0, 10], 2: [-36, 36, -50, 0, 14] },
      ev: { 1: b => { b.vz = 370; b.z = 0.01; b.vx = clamp((G.p.x - b.x) / 0.78, -270, 270); snd('jump'); dust(b.x, 6); },
        2: b => { snd('boom'); shake(5); burst(b.x, GROUND - 4, 24, PAL.purple, 140, 0.5, 200, 2); for (const s of [-1, 1]) G.haz.push({ type: 'gwave', x: b.x + s * 22, dir: s, sp: 215, t: 0, pal: 'purple', h: 20, dmg: 10 }); } },
      move(b, dt) { if (b.fi === 1) { b.hold = 1; b.x += b.vx * dt; if (b.landed || (b.z <= 0 && b.atkT > 0.4)) { b.hold = 0; b.fi = 2; b.ft = 0; } } } },
    whirl: { seq: [['moves2', 0, 280], ['moves2', 4, 720], ['moves1', 0, 320]], tele: [0],
      move(b, dt) {
        if (b.fi !== 1) return;
        b.x += b.face * 150 * dt; b.wt = (b.wt || 0) - dt;
        if (b.wt <= 0) { b.wt = 0.15; snd('swing'); if (overlap(pBox(G.p), relBox(b, [-42, 42, -90, 0]))) hurtPlayer(7, b.x); }
        if (Math.random() < 0.6) part(b.x + rnd(-40, 40), GROUND - rnd(20, 70), -b.face * 60, rnd(-20, 20), 0.3, pick(PAL.purple), 1, 0, 1);
      } },
    antiair: { seq: [['moves1', 0, 130], ['moves1', 5, 400], ['moves1', 0, 260]], tele: [0],
      hits: { 1: [-10, 48, -130, -30, 12] }, ev: { 1: b => { snd('slash'); b.vz = 180; b.z = 0.01; } } },
    dashpunch: { seq: [['moves1', 7, 320], ['moves1', 3, 320], ['moves1', 0, 220]], tele: [0],
      hits: { 1: [0, 52, -84, -20, 12] },
      move(b, dt) { if (b.fi === 0 && b.ft > 140 && Math.abs(G.p.x - b.x) > 40) { b.x += b.face * 320 * dt; G.ghosts.push({ x: b.x, z: 0, t: 0, m: FR('raven', 'moves1', 7), face: b.face, key: 'raven' }); } },
      ev: { 1: b => { snd('slash'); G.haz.push({ type: 'arc', x: b.x + b.face * 24, y: GROUND - 50, face: b.face, t: 0, pal: 'purple', r: 40 }); } } },
    clones: { seq: [['moves2', 5, 700], ['idle', 0, 400]], armor: 1,
      ev: { 0: b => { snd('bolt'); burst(b.x + b.face * 20, GROUND - 50, 20, PAL.purple, 80, 0.5, -20, 2);
        const first = Math.random() < 0.5 ? 1 : -1;
        G.haz.push({ type: 'clone', dir: first, x: first > 0 ? -40 : W + 40, t: 0, warn: 0.75 });
        G.haz.push({ type: 'clone', dir: -first, x: first > 0 ? W + 40 : -40, t: -0.75, warn: 0.75 }); } } },
    phase: { seq: [['moves2', 5, 1000], ['idle', 0, 300]], armor: 1, cd: 0.3,
      start(b) { banner('THE BLADE REMEMBERS', 'phase two: shadow clones', 1.8, '#d8b4ff'); snd('roar'); G.flash = 0.5; G.flashC = '#9a5cff'; burst(b.x, GROUND - 50, 40, PAL.purple, 160, 0.8, -20, 2); } },
  },
  aura(b) { if (b.phase === 2 && Math.random() < 0.5) part(b.x + rnd(-14, 14), GROUND - rnd(0, 80), rnd(-10, 10), rnd(-50, -20), 0.6, pick(PAL.purple), 1, 0, 1); },
  under(b) { if (b.st === 'atk' && b.atk.under) b.atk.under(b); },
  dying(b) { b.fade = Math.max(0, 1 - (b.t - 1.0) / 1.6); },
};

/* --- Leonis, the Cinder King (the lion knight) --- */
const LION_JUMP = [['jump', 0, 320], ['jump', 1, 99999], ['jump', 3, 460], ['idle', 0, 160]];
const LEONIS = {
  key: 'lion', name: 'Leonis, the Cinder King', short: 'LEONIS', hp: 1350, bw: 20, bh: 100, col: 'fire', pal: 'fire', poise: 100, phase2: true,
  speed: 58, near: [70, 110],
  anims: { idle: S('idle', [0, 1, 2, 3], 180), walk: S('dash', [0, 1, 2, 3], 160), hurt: S('hurt', [0, 1, 2], [110, 170, 260]), death: S('death', [0, 1, 2], [380, 480, 99999]) },
  cd: b => b.phase === 2 ? rnd(0.45, 0.8) : rnd(0.8, 1.3),
  pick(b) {
    const ad = Math.abs(G.p.x - b.x);
    const pool = [['slash', ad < 110 ? 3 : 0.3], ['heavy', ad < 140 ? 2.5 : 0.8], ['breath', ad < 190 ? 2 : 0.6], ['jump', ad > 90 ? 2.2 : 0.6], ['aoe', ad < 90 ? 2 : 0.4], ['dash', ad > 130 ? 2 : 0.3]];
    if (b.phase === 2) pool.push(['special', 2.6], ['aoe', 1]);
    return wpick(pool, b.last);
  },
  atk: {
    slash: { seq: S('slash', [0, 1, 2, 3], [440, 90, 90, 340]), tele: [0],
      hits: { 2: [0, 64, -90, 0, 10], 3: [0, 88, -105, 0, 15] },
      ev: { 1: () => snd('slash'), 3: () => { snd('fire'); shake(3); } },
      move(b, dt) { if (b.fi === 1 || b.fi === 2) b.x += b.face * 130 * dt; } },
    heavy: { seq: S('heavy', [0, 1, 2, 3, 4], [260, 230, 400, 140, 620]), tele: [1, 2],
      hits: { 3: [0, 74, -115, 0, 18] },
      ev: { 3: b => { snd('heavy'); shake(6); buzz(30); },
        4: b => { snd('fire'); const n = b.phase === 2 ? 6 : 4; for (let i = 0; i < n; i++) G.haz.push({ type: 'pillar', x: b.x + b.face * (78 + i * 38), t: -i * 0.12, warn: 0.42, pal: 'fire', dmg: 13 }); } } },
    breath: { seq: S('breath', [0, 1, 2, 3, 4, 3, 4], [230, 270, 330, 300, 300, 300, 300]), tele: [1, 2],
      ev: { 3: b => { snd('roarfire'); b.breathOn = 1; b.bt = 0; } },
      end(b) { b.breathOn = 0; },
      move(b, dt) {
        if (!b.breathOn) return;
        const mx = b.x + b.face * 34, my = GROUND - b.z - 74;
        for (let i = 0; i < 6; i++) { const sp = rnd(220, 330); part(mx, my + rnd(-3, 3), b.face * sp, rnd(20, 95), rnd(0.35, 0.6), pick(PAL.fire), Math.random() < 0.4 ? 3 : 2, 30, 1); }
        b.bt -= dt;
        if (b.bt <= 0) { b.bt = 0.2; if (overlap(pBox(G.p), relBox(b, [28, 205, -92, 0]))) hurtPlayer(9, b.x); }
      } },
    jump: { seq: LION_JUMP, tele: [0],
      hits: { 1: [-22, 22, -100, 0, 12], 2: [-52, 52, -60, 0, 16] },
      ev: { 1: b => { b.vz = 430; b.z = 0.01; b.vx = clamp((G.p.x - b.x) / 0.9, -290, 290); snd('jump'); dust(b.x, 12); },
        2: b => { snd('boom'); shake(7); buzz(40); burst(b.x, GROUND - 4, 30, PAL.fire, 160, 0.6, 200, 2); for (const s of [-1, 1]) G.haz.push({ type: 'gwave', x: b.x + s * 30, dir: s, sp: 205, t: 0, pal: 'fire', h: 24, dmg: 11 }); } },
      move(b, dt) { if (b.fi === 1) { b.hold = 1; b.x += b.vx * dt; LION_JUMP[1][1] = b.vz > 40 ? 1 : 2; if (b.landed || (b.z <= 0 && b.atkT > 0.5)) { b.hold = 0; b.fi = 2; b.ft = 0; } } } },
    dash: { seq: [['dash', 0, 380], ['dash', 1, 90], ['dash', 2, 90], ['dash', 3, 90], ['dash', 1, 90], ['dash', 2, 90], ['dash', 3, 90], ['idle', 0, 320]], tele: [0], ghost: 1,
      hits: { 1: [-10, 34, -85, 0, 14], 2: [-10, 34, -85, 0, 14], 3: [-10, 34, -85, 0, 14], 4: [-10, 34, -85, 0, 14], 5: [-10, 34, -85, 0, 14], 6: [-10, 34, -85, 0, 14] },
      ev: { 1: () => snd('whoosh') },
      move(b, dt) {
        if (b.fi < 1 || b.fi > 6) return;
        b.x += b.face * 350 * dt;
        part(b.x - b.face * 20, GROUND - rnd(2, 30), -b.face * rnd(20, 60), rnd(-60, -10), 0.4, pick(PAL.fire), 2, 0, 1);
        if (b.x <= 27 || b.x >= W - 27) { b.fi = 7; b.ft = 0; shake(3); }
      } },
    aoe: { seq: S('aoe', [0, 1, 2, 3, 4], [400, 500, 400, 520, 340]), tele: [0, 1, 2], armor: 1,
      hits: { 3: [-98, 98, -115, 0, 20] },
      ev: { 0: () => snd('warn'), 3: b => { snd('boom'); snd('fire'); shake(8); buzz(60); G.flash = 0.35; G.flashC = '#ff7a2a'; burst(b.x, GROUND - 40, 50, PAL.fire, 220, 0.7, 60, 2);
        if (b.phase === 2) for (let i = 0; i < 3; i++) G.haz.push({ type: 'pillar', x: rnd(30, W - 30), t: -0.2 - i * 0.15, warn: 0.6, pal: 'fire', dmg: 13 }); } },
      under(b) { if (b.fi <= 2) { const k = (b.atkT % 0.3) / 0.3; ctx.strokeStyle = `rgba(255,90,40,${0.35 + 0.4 * (((G.t * 12) | 0) % 2)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(b.x, GROUND - 1, 98, 8, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(b.x, GROUND - 1, 98 * k, 8 * k, 0, 0, 7); ctx.stroke(); } } },
    special: { seq: S('special', [0, 1, 2, 3, 4, 5], [400, 110, 110, 170, 270, 430]), tele: [0], armor: 1,
      hits: { 2: [0, 72, -100, 0, 14], 3: [0, 72, -100, 0, 14] },
      ev: { 1: () => snd('slash'), 5: b => { snd('roarfire'); shake(5); G.haz.push({ type: 'gwave', x: b.x + b.face * 60, dir: b.face, sp: 250, t: 0, pal: 'fire', h: 40, dmg: 16 }); } } },
    phase: { seq: [['aoe', 1, 1300], ['idle', 0, 300]], armor: 1, cd: 0.6,
      start(b) { banner('THE CINDER KING BURNS', 'phase two: his imps answer', 2, '#ffb23d'); snd('roar'); G.flash = 0.6; G.flashC = '#ff5a1a'; shake(6); G.mobs.push(newImp(30, 0), newImp(W - 30, 0)); } },
  },
  aura(b) {
    if (Math.random() < (b.phase === 2 ? 0.9 : 0.35)) part(b.x + rnd(-24, 24), GROUND - rnd(0, 90), rnd(-8, 8), rnd(-60, -25), rnd(0.5, 0.9), pick(PAL.fire), 1, -10, 1);
  },
  under(b) {
    if (b.st === 'atk' && b.atk.under) b.atk.under(b);
    const a = (b.phase === 2 ? 0.3 : 0.16) * b.alpha * b.fade;
    const gr = ctx.createRadialGradient(b.x, GROUND - b.z - 55, 8, b.x, GROUND - b.z - 55, 90); gr.addColorStop(0, `rgba(255,110,40,${a})`); gr.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(b.x - 95, GROUND - b.z - 150, 190, 160); ctx.globalCompositeOperation = 'source-over';
  },
  dying(b) { b.fade = Math.max(0, 1 - (b.t - 2.0) / 1.2); },
};

/* ---------- the Wraith of the Blue Pyre (from the first demo, rebuilt on the new systems) ---------- */
function newWraith() {
  const b = { kind: 'wraith', x: W - 110, hov: 0, z: 0, face: -1, hp: 960, max: 960, phase: 1, st: 'intro', t: 0, cd: 2.0, flash: 0, alpha: 0, tilt: 0, nearT: 0, last: '', n: 0, fired: 0, glow: 0, bw: 26, h: 120, col: 'blue', solid: true, poise: 0 };
  b.box = () => { const top = bossTop(b); return { x0: b.x - 34, x1: b.x + 34, y0: top + 40, y1: GROUND }; };
  b.alive = () => b.st !== 'dying' && b.st !== 'intro' && b.alpha > 0.5;
  b.damage = (dmg) => {
    b.hp -= dmg; b.flash = 0.14;
    if (b.hp <= b.max / 2 && b.phase === 1) b.pendingPhase = 1;
    if (b.hp <= 0) { b.hp = 0; b.st = 'dying'; b.t = 0; G.haz = G.haz.filter(h => h.type === 'spark'); G.proj = G.proj.filter(o => !o.foe); G.slow = 0.3; snd('boom'); banner('WRAITH BANISHED', '', 3); G.score += 2000; buzz(120); }
    return dmg;
  };
  b.interrupt = () => { if (['bolts', 'pyre', 'tide', 'nova', 'rain'].includes(b.st) && b.t < 0.6) { b.st = 'stagger'; b.t = 0; } };
  return b;
}
function bossTop(b) { return GROUND + 6 + b.hov - 163; }
function orb(b) { return { x: b.x + 53 * b.face, y: bossTop(b) + 58 }; }
function pickWraith(b) {
  const p = G.p, dx = Math.abs(p.x - b.x);
  if (b.pendingPhase) { b.pendingPhase = 0; b.phase = 2; return 'roar'; }
  if (dx < 85 && b.nearT > 0.7 && b.last !== 'nova') return 'nova';
  const pool = [['bolts', 3], ['pyre', 3], ['tide', 2.5]];
  if (b.phase === 2) pool.push(['rain', 2.2]);
  if (b.n % 4 === 3 || dx < 70) pool.push(['tele', 3]);
  return wpick(pool, b.last);
}
function wraithIdle(b, cd) { b.st = 'idle'; b.t = 0; b.cd = cd != null ? cd : (b.phase === 2 ? rnd(0.6, 1.0) : rnd(1.0, 1.5)); }
function updateWraith(b, dt) {
  b.t += dt; b.flash = Math.max(0, b.flash - dt); b.hov = Math.sin(G.t * 2.2) * 3;
  const p = G.p, f2 = b.phase === 2;
  if (b.st !== 'tele' && b.st !== 'dying') b.face = p.x < b.x ? -1 : 1;
  b.glow = lerp(b.glow, (['bolts', 'nova', 'tide', 'pyre', 'rain', 'roar'].includes(b.st) && b.t < 0.7) ? 1 : 0, 0.1);
  if (b.alpha > 0.2 && Math.random() < 0.6) part(b.x + rnd(-55, 55), GROUND - rnd(0, 20), rnd(-6, 6), rnd(-50, -20), rnd(0.6, 1.3), Math.random() < .5 ? '#4d9dff' : '#9fd6ff', 1, -10, 1);
  if (Math.abs(p.x - b.x) < 90) b.nearT += dt; else b.nearT = Math.max(0, b.nearT - dt);
  b.tilt = lerp(b.tilt, 0, 0.1);
  switch (b.st) {
    case 'intro':
      b.alpha = Math.min(1, b.t / 1.4);
      if (Math.random() < 0.9) part(b.x + rnd(-60, 60), GROUND, rnd(-10, 10), rnd(-120, -40), 0.8, '#4d9dff', 2, 0, 1);
      if (b.t > 1.6) wraithIdle(b, 1.0);
      return;
    case 'idle': {
      const dx = p.x - b.x, ad = Math.abs(dx);
      let v = 0; if (ad > 170) v = Math.sign(dx) * 40;
      b.x = clamp(b.x + v * dt * (f2 ? 1.3 : 1), 70, W - 70);
      b.cd -= dt;
      if (b.cd <= 0 && G.mode === 'play') { const a = pickWraith(b); b.st = a; b.last = a; b.t = 0; b.fired = 0; b.n++; }
      return;
    }
    case 'stagger': if (b.t > 0.7) wraithIdle(b); return;
    case 'bolts': {
      const o = orb(b); b.tilt = -0.06 * b.face;
      if (b.t < 0.6) { if (Math.random() < 0.8) { const a = Math.random() * 6.28; part(o.x + Math.cos(a) * 20, o.y + Math.sin(a) * 20, -Math.cos(a) * 40, -Math.sin(a) * 40, 0.4, '#bfe6ff', 1, 0, 1); } if (!b.fired && b.t > 0.05) { b.fired = -1; snd('warn'); } }
      else if (b.fired <= 0) {
        b.fired = 1; snd('bolt');
        const n = f2 ? 5 : 3, tx = p.x, ty = GROUND - p.z - 34, base = Math.atan2(ty - o.y, tx - o.x);
        for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.28, sp = f2 ? 175 : 150; G.proj.push({ type: 'bolt', x: o.x, y: o.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: 10, life: 4, foe: 1 }); }
      }
      if (b.t > 1.05) wraithIdle(b);
      return;
    }
    case 'pyre': {
      if (b.t > 0.25 && !b.fired) {
        b.fired = 1; snd('warn');
        const n = f2 ? 5 : 3, gap = f2 ? 56 : 64, start = p.x - gap * Math.floor(n / 2) + rnd(-10, 10);
        for (let i = 0; i < n; i++) { const x = start + i * gap; if (x > 10 && x < W - 10) G.haz.push({ type: 'pillar', x, t: -i * (f2 ? 0.05 : 0.09), warn: f2 ? 0.65 : 0.8, pal: 'blue', dmg: 14 }); }
      }
      b.tilt = 0.04 * b.face;
      if (b.t > 1.2) wraithIdle(b);
      return;
    }
    case 'tide': {
      if (b.t < 0.5 && Math.random() < 0.8) part(b.x + rnd(-40, 40), GROUND - 2, rnd(-30, 30), rnd(-60, -20), 0.4, '#4d9dff', 2, 0, 1);
      if (b.t > 0.5 && b.fired < 1) { b.fired = 1; snd('fire'); G.haz.push({ type: 'gwave', x: b.x + b.face * 40, dir: b.face, sp: f2 ? 250 : 205, t: 0, pal: 'blue', h: 22, dmg: 12 }); }
      if (f2 && b.t > 1.15 && b.fired < 2) { b.fired = 2; snd('fire'); G.haz.push({ type: 'gwave', x: b.x + b.face * 40, dir: b.face, sp: 290, t: 0, pal: 'blue', h: 22, dmg: 12 }); }
      if (b.t > (f2 ? 1.6 : 1.1)) wraithIdle(b);
      return;
    }
    case 'nova': {
      if (b.t > 0.7 && !b.fired) { b.fired = 1; snd('boom'); shake(4); G.haz.push({ type: 'nova', x: b.x, t: 0 }); }
      if (b.t > 1.3) { wraithIdle(b); b.nearT = 0; }
      return;
    }
    case 'rain': {
      if (b.t > 0.3 && b.fired < 8) {
        if (b.t > 0.3 + b.fired * 0.12) { b.fired++; const x = b.fired === 1 ? p.x : rnd(20, W - 20); G.haz.push({ type: 'drop', x, t: 0, y: -10 }); }
      }
      b.tilt = -0.05 * b.face;
      if (b.t > 1.7) wraithIdle(b);
      return;
    }
    case 'tele': {
      if (b.t < 0.35) b.alpha = 1 - b.t / 0.35;
      else if (!b.fired) {
        b.fired = 1; const side = p.x < W / 2 ? 1 : -1;
        b.x = clamp(p.x + side * rnd(140, 180), 70, W - 70); b.face = p.x < b.x ? -1 : 1;
        burst(b.x, GROUND - 60, 30, ['#4d9dff', '#bfe6ff'], 100, 0.6, -20, 2);
      } else b.alpha = Math.min(1, (b.t - 0.35) / 0.3);
      if (b.t > 0.75) { b.alpha = 1; wraithIdle(b, 0.4); }
      return;
    }
    case 'roar': {
      if (b.t < 0.05) { banner('THE PYRE RISES', 'phase two', 2); snd('boom'); }
      shake(3); b.glow = 1;
      part(b.x + rnd(-70, 70), GROUND - rnd(0, 140), rnd(-20, 20), rnd(-120, -40), 0.7, '#9fd6ff', 2, 0, 1);
      if (b.t > 0.4 && !b.fired) { b.fired = 1; G.flash = 0.6; G.flashC = '#4d9dff'; G.haz.push({ type: 'nova', x: b.x, t: 0 }); }
      if (b.t > 1.5) wraithIdle(b, 0.6);
      return;
    }
    case 'dying': {
      b.alpha = Math.max(0, 1 - b.t / 2.6);
      for (let i = 0; i < 4; i++) part(b.x + rnd(-60, 60), GROUND - rnd(0, 150), rnd(-20, 20), rnd(-90, -30), rnd(0.6, 1.4), Math.random() < .5 ? '#bfe6ff' : '#4d9dff', 2, -20, 1);
      if (b.t > 3 && G.mode === 'play') chapterClear();
      return;
    }
  }
}
function drawWraith(b) {
  if (b.alpha <= 0) return;
  const top = Math.round(bossTop(b)), img = IMG.boss, ax = 95;
  const ga = (0.22 + b.glow * 0.3 + (b.phase === 2 ? 0.12 : 0)) * b.alpha * (0.9 + Math.sin(G.t * 6) * 0.1);
  const gr = ctx.createRadialGradient(b.x, top + 90, 10, b.x, top + 90, 120); gr.addColorStop(0, `rgba(77,157,255,${ga})`); gr.addColorStop(1, 'rgba(77,157,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(b.x - 130, top - 40, 260, 220);
  ctx.fillStyle = `rgba(0,0,10,${0.4 * b.alpha})`; ctx.beginPath(); ctx.ellipse(b.x, GROUND + 2, 70, 6, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.globalAlpha = b.alpha;
  ctx.translate(Math.round(b.x), GROUND + 6); ctx.rotate(b.tilt); ctx.scale(-b.face, 1);
  const sh = b.st === 'stagger' ? Math.sin(G.t * 60) * 2 : 0;
  ctx.drawImage(img, -ax + sh, Math.round(top - GROUND - 6));
  if (b.flash > 0) { ctx.globalAlpha = Math.min(1, b.flash * 7) * b.alpha; ctx.drawImage(IMG.bossW, -ax + sh, Math.round(top - GROUND - 6)); }
  ctx.restore();
  if ((b.st === 'bolts' && b.t < 0.65) || (b.st === 'rain' && b.t < 0.5)) {
    const o = orb(b), r = 3 + Math.min(1, b.t / 0.6) * 7 + Math.sin(G.t * 30);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(120,190,255,.5)'; circ(ctx, o.x, o.y, r + 3); ctx.fillStyle = '#e6f4ff'; circ(ctx, o.x, o.y, r * 0.5); ctx.globalCompositeOperation = 'source-over';
  }
  if (b.st === 'nova' && b.t < 0.7) {
    ctx.strokeStyle = `rgba(160,210,255,${0.4 + Math.sin(G.t * 40) * 0.3})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(b.x, GROUND - 1, 150 * (1 - b.t / 0.7) + 20, 8, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  }
}
function updateBoss(b, dt) { if (b.kind === 'wraith') updateWraith(b, dt); else updateActor(b, dt); }
function drawBoss(b) { if (b.kind === 'wraith') drawWraith(b); else drawActor(b); }
