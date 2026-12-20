
/* ---------- hazards & projectiles ---------- */
function updateHaz(dt) {
  const p = G.p, pb = pBox(p);
  for (const h of G.haz) {
    h.t += dt;
    if (h.type === 'pillar') {
      const P = PAL[h.pal || 'blue'];
      if (h.t > h.warn && !h.boom) { h.boom = 1; snd('fire'); shake(2); }
      if (h.t > h.warn && h.t < h.warn + 0.55) {
        if (Math.random() < 0.9) part(h.x + rnd(-8, 8), GROUND - rnd(0, 90), rnd(-10, 10), rnd(-90, -40), 0.4, P[1 + ((Math.random() * 3) | 0)], 2, 0, 1);
        if (overlap(pb, { x0: h.x - 11, x1: h.x + 11, y0: GROUND - 100, y1: GROUND })) hurtPlayer(h.dmg || 14, h.x);
      }
      h.dead = h.t > h.warn + 0.7;
    } else if (h.type === 'gwave') {
      h.x += h.dir * h.sp * dt;
      const P = PAL[h.pal];
      if (Math.random() < 0.9) part(h.x + rnd(-8, 8), GROUND - rnd(0, h.h * 0.7), -h.dir * rnd(10, 40), rnd(-60, -20), 0.35, P[1 + ((Math.random() * 3) | 0)], 2, 0, 1);
      if (!h.hit && overlap(pb, { x0: h.x - 12, x1: h.x + 12, y0: GROUND - h.h + 4, y1: GROUND })) { if (hurtPlayer(h.dmg, h.x - h.dir * 20) || p.inv > 0) h.hit = p.st === 'dodge' ? 0 : 1; }
      h.dead = h.x < -40 || h.x > W + 40;
    } else if (h.type === 'nova') {
      const r = h.t * 260; h.r = r;
      const dx = Math.abs(p.x - h.x);
      if (dx < r && dx > r - 34 && p.z < 22 && r < 150) hurtPlayer(13, h.x);
      h.dead = r > 150;
    } else if (h.type === 'drop') {
      if (h.t > 0.7) { h.y += 420 * dt; if (Math.random() < .8) part(h.x + rnd(-3, 3), h.y - 4, 0, -20, 0.3, '#9fd6ff', 1, 0, 1); }
      if (h.y > 0 && overlap(pb, { x0: h.x - 6, x1: h.x + 6, y0: h.y - 6, y1: h.y + 6 })) { hurtPlayer(11, h.x); h.dead = 1; }
      if (h.y >= GROUND - 3) { h.dead = 1; burst(h.x, GROUND - 3, 10, ['#4d9dff', '#bfe6ff'], 70, 0.4, 150, 1); }
    } else if (h.type === 'clone') {
      if (h.t > h.warn) {
        if (!h.go) { h.go = 1; snd('whoosh'); }
        h.x += h.dir * 400 * dt;
        if (((h.t * 60) | 0) % 2 === 0) G.ghosts.push({ x: h.x, z: 0, t: 0, m: FR('raven', 'moves1', 7), face: h.dir, key: 'raven' });
        if (!h.hit && overlap(pb, { x0: h.x - 12, x1: h.x + 12, y0: GROUND - 70, y1: GROUND })) { h.hit = 1; hurtPlayer(12, h.x - h.dir * 20); }
        h.dead = (h.dir > 0 && h.x > W + 50) || (h.dir < 0 && h.x < -50);
      } else if (h.t > 0 && !h.warned) { h.warned = 1; snd('warn'); }
    } else if (h.type === 'slash' || h.type === 'arc') { h.dead = h.t > 0.22; }
    else if (h.type === 'ring') { h.dead = h.t > 0.6; }
    else if (h.type === 'shock') { h.dead = h.t > 0.35; }
    else if (h.type === 'spark') { h.dead = h.t > (h.big ? 0.2 : 0.13); }
    else if (h.type === 'boomfx') { h.dead = h.t > 0.35; }
    else if (h.type === 'trail') { h.dead = h.t > h.dur; }
    else if (h.type === 'glow') { h.dead = h.t > 0.28; }
    else if (h.type === 'beam') { h.dead = h.t > 1.3; }
    else if (h.type === 'dring') { h.dead = h.t > 0.4; }
  }
  G.haz = G.haz.filter(h => !h.dead);
  for (const o of G.proj) {
    o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
    if (o.type === 'bolt') {
      if (Math.random() < 0.9) part(o.x, o.y, rnd(-10, 10), rnd(-10, 10), 0.3, Math.random() < .5 ? '#4d9dff' : '#bfe6ff', 1, 0, 1);
      if (overlap(pb, { x0: o.x - 5, x1: o.x + 5, y0: o.y - 5, y1: o.y + 5 })) { if (hurtPlayer(o.dmg, o.x) || p.st !== 'dodge') { o.life = 0; burst(o.x, o.y, 8, ['#bfe6ff', '#4d9dff'], 80, 0.3, 0, 1); } }
      if (o.y > GROUND) { o.life = 0; burst(o.x, GROUND - 2, 6, ['#4d9dff'], 60, 0.3, 100, 1); }
    } else if (o.type === 'ember') {
      o.vy += o.g * dt;
      if (Math.random() < 0.9) part(o.x, o.y, rnd(-10, 10), rnd(-20, 0), 0.3, pick(PAL.fire), 1, 0, 1);
      if (overlap(pb, { x0: o.x - 5, x1: o.x + 5, y0: o.y - 5, y1: o.y + 5 })) { if (hurtPlayer(o.dmg, o.x) || p.st !== 'dodge') { o.life = 0; burst(o.x, o.y, 10, PAL.fire, 80, 0.3, 100, 1); } }
      if (o.y > GROUND - 2) { o.life = 0; burst(o.x, GROUND - 2, 12, PAL.fire, 80, 0.4, 150, 1); snd('pop'); G.haz.push({ type: 'boomfx', x: o.x, y: GROUND - 4, t: 0, r: 12 }); if (Math.abs(p.x - o.x) < 14 && p.z < 10) hurtPlayer(o.dmg, o.x); }
    } else if (o.type === 'moonwave') {
      if (Math.random() < 0.8) part(o.x - Math.sign(o.vx) * 6, o.y + rnd(-20, 20), -o.vx * 0.2, 0, 0.3, '#fff6cf', 1, 0, 1);
      for (const t of targets()) {
        const id = t === G.boss ? 'boss' : G.mobs.indexOf(t);
        if (!o.hit[id] && overlap({ x0: o.x - 10, x1: o.x + 10, y0: o.y - 30, y1: o.y + 30 }, t.box())) { o.hit[id] = 1; hitTarget(t, o.dmg, o.x, o.y, 1, Math.sign(o.vx)); }
      }
      for (const q of G.proj) if (q.foe && Math.abs(q.x - o.x) < 14 && Math.abs(q.y - o.y) < 34) { q.life = 0; burst(q.x, q.y, 5, ['#fff6cf'], 60, 0.3, 0, 1); }
    }
  }
  G.proj = G.proj.filter(o => o.life > 0 && o.x > -40 && o.x < W + 40);
}

/* ---------- drawing ---------- */
function flame(x, y, w, h, t, pal) {
  const cols = PAL[pal || 'blue'];
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = cols[k];
    const ww = w * (1 - k * 0.22), hh = h * (1 - k * 0.2);
    for (let i = -ww / 2; i < ww / 2; i += 2) {
      const f = hh * (0.6 + 0.4 * Math.abs(Math.sin(t * 14 + i * 0.7 + k))) * (1 - Math.abs(i) / (ww / 2 + 2) * 0.5);
      ctx.fillRect(Math.round(x + i), Math.round(y - f), 2, Math.round(f));
    }
  }
}
function drawHaz(front) {
  for (const h of G.haz) {
    const isFront = h.type === 'spark' || h.type === 'boomfx' || h.type === 'slash' || h.type === 'arc' || h.type === 'ring' || h.type === 'trail' || h.type === 'glow';
    if (isFront !== front) continue;
    if (h.type === 'pillar') {
      if (h.t < 0) continue;
      const P = PAL[h.pal || 'blue'], fire = h.pal === 'fire';
      if (h.t < h.warn) {
        const on = ((h.t * 14) | 0) % 2;
        ctx.fillStyle = fire ? (on ? 'rgba(255,200,120,.9)' : 'rgba(255,90,30,.5)') : (on ? 'rgba(150,200,255,.9)' : 'rgba(77,157,255,.5)');
        ctx.fillRect(h.x - 11, GROUND - 1, 22, 2);
        ctx.fillStyle = fire ? 'rgba(255,90,30,.16)' : 'rgba(77,157,255,.18)'; ctx.fillRect(h.x - 11, GROUND - 100, 22, 99);
        ctx.fillStyle = fire ? 'rgba(255,180,100,.5)' : 'rgba(160,210,255,.5)'; ctx.fillRect(h.x - 11, GROUND - 100 + ((h.t * 200) % 99), 22, 1);
      } else {
        const k = h.t - h.warn, s = k < 0.08 ? k / 0.08 : k > 0.5 ? Math.max(0, 1 - (k - 0.5) / 0.2) : 1;
        ctx.globalCompositeOperation = 'lighter'; flame(h.x, GROUND, 24, 100 * s, G.t + h.x, h.pal); ctx.globalCompositeOperation = 'source-over';
      }
    } else if (h.type === 'gwave') {
      ctx.globalCompositeOperation = 'lighter'; flame(h.x, GROUND, h.h > 30 ? 40 : 26, h.h, G.t * 1.5 + h.x * 0.1, h.pal); ctx.globalCompositeOperation = 'source-over';
    } else if (h.type === 'nova') {
      ctx.globalCompositeOperation = 'lighter';
      for (const s of [-1, 1]) flame(h.x + s * h.r, GROUND, 18, 24 * (1 - h.r / 160), G.t + s, 'blue');
      ctx.fillStyle = `rgba(77,157,255,${0.25 * (1 - h.r / 150)})`; ctx.fillRect(h.x - h.r, GROUND - 3, h.r * 2, 3);
      ctx.globalCompositeOperation = 'source-over';
    } else if (h.type === 'drop') {
      const k = Math.min(1, h.t / 0.7);
      ctx.fillStyle = `rgba(120,190,255,${0.3 + 0.4 * (((h.t * 12) | 0) % 2)})`;
      ctx.fillRect(Math.round(h.x - 4 - k * 3), GROUND - 1, Math.round(8 + k * 6), 2);
      if (h.y > -6) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#3d8bff'; circ(ctx, h.x, h.y, 6); ctx.fillStyle = '#e6f4ff'; circ(ctx, h.x, h.y, 3); ctx.globalCompositeOperation = 'source-over'; }
    } else if (h.type === 'clone') {
      if (h.t < 0) continue;
      if (h.t < h.warn) {
        const on = ((h.t * 14) | 0) % 2;
        ctx.fillStyle = on ? 'rgba(220,150,255,.8)' : 'rgba(150,70,255,.35)'; ctx.fillRect(0, GROUND - 40, W, 1);
        ctx.fillStyle = 'rgba(150,70,255,.12)'; ctx.fillRect(0, GROUND - 70, W, 70);
        ctx.font = '700 22px "Pixelify Sans", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = on ? '#fff' : '#d8b4ff';
        ctx.fillText('!', h.dir > 0 ? 14 : W - 14, GROUND - 48);
      } else {
        const m = FR('raven', 'moves1', 7);
        spr('raven', m, h.x, GROUND, h.dir, { alpha: 0.85 });
        spr('raven', m, h.x, GROUND, h.dir, { alpha: 0.6, img: IMG.ravenG });
      }
    } else if (h.type === 'trail') {
      drawTrail(h);
    } else if (h.type === 'glow') {
      const k = h.t / 0.28, g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r);
      g.addColorStop(0, `rgba(${h.c},${0.2 * (1 - k)})`); g.addColorStop(1, `rgba(${h.c},0)`);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2); ctx.globalCompositeOperation = 'source-over';
    } else if (h.type === 'beam') {
      const k = h.t / 1.3, a = k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88, w = 26 + 30 * (1 - a);
      const g = ctx.createLinearGradient(h.x - w, 0, h.x + w, 0);
      g.addColorStop(0, 'rgba(190,225,255,0)'); g.addColorStop(0.5, `rgba(235,245,255,${0.55 * a})`); g.addColorStop(1, 'rgba(190,225,255,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(h.x - w, 0, w * 2, GROUND);
      ctx.fillStyle = `rgba(255,255,255,${0.5 * a})`; ctx.fillRect(h.x - 2, 0, 4, GROUND); ctx.globalCompositeOperation = 'source-over';
    } else if (h.type === 'dring') {
      const k = h.t / 0.4, e = 1 - (1 - k) * (1 - k);
      ctx.strokeStyle = `rgba(200,210,235,${0.45 * (1 - k)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(h.x, GROUND, 6 + h.w * e, 2 + 3 * e, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
    } else if (h.type === 'slash') {
      const k = h.t / 0.22, cx = h.x + h.face * 10, cy = GROUND - h.z - 62;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(h.face, h.up ? -1 : 1);
      ctx.globalCompositeOperation = 'lighter';
      const a0 = -1.9, a1 = lerp(-1.2, 1.25, Math.min(1, k * 2.2));
      ctx.fillStyle = `rgba(230,242,255,${1 - k})`;
      ctx.beginPath(); ctx.arc(0, 0, 70, a0, a1); ctx.arc(14, 4, 56, a1, a0, true); ctx.fill();
      ctx.fillStyle = `rgba(120,180,255,${0.7 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(0, 0, 78, a0 + 0.2, a1); ctx.arc(0, 0, 70, a1, a0 + 0.2, true); ctx.fill();
      ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    } else if (h.type === 'arc') {
      const k = h.t / 0.22, P = PAL[h.pal];
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(h.face, 1); ctx.globalCompositeOperation = 'lighter';
      const a0 = -1.6, a1 = lerp(-1.0, 1.4, Math.min(1, k * 2.5));
      ctx.globalAlpha = 1 - k; ctx.fillStyle = P[3];
      ctx.beginPath(); ctx.arc(0, 0, h.r, a0, a1); ctx.arc(10, 2, h.r - 10, a1, a0, true); ctx.fill();
      ctx.fillStyle = P[1]; ctx.beginPath(); ctx.arc(0, 0, h.r + 6, a0 + 0.2, a1); ctx.arc(0, 0, h.r, a1, a0 + 0.2, true); ctx.fill();
      ctx.restore(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    } else if (h.type === 'ring') {
      const k = h.t / 0.6; ctx.strokeStyle = `rgba(255,246,207,${1 - k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(h.x, h.y, 10 + k * 140, 0, 7); ctx.stroke();
      ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(h.x, h.y, k * 100, 0, 7); ctx.stroke();
    } else if (h.type === 'shock') {
      const k = h.t / 0.35; ctx.fillStyle = `rgba(220,235,255,${0.8 * (1 - k)})`;
      ctx.fillRect(h.x - 10 - k * 80, GROUND - 3, 20 + k * 160, 3);
    } else if (h.type === 'spark') { // impact star: hot core, rays, glow
      const D = h.big ? 0.22 : 0.15, k = Math.min(1, h.t / D), e = 1 - (1 - k) * (1 - k), R = h.big ? 30 : 18;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, R * 1.6);
      g.addColorStop(0, `rgba(255,255,255,${0.28 * (1 - k)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(h.x - R * 1.6, h.y - R * 1.6, R * 3.2, R * 3.2);
      ctx.lineCap = 'round';
      for (const [an, l] of h.rays || []) {
        const r0 = R * (0.2 + 0.7 * e) * l, r1 = R * (0.5 + 0.9 * e) * l, c = Math.cos(an), sn = Math.sin(an);
        ctx.strokeStyle = h.c; ctx.globalAlpha = 1 - k; ctx.lineWidth = h.big ? 2.5 : 1.8;
        ctx.beginPath(); ctx.moveTo(h.x + c * r0, h.y + sn * r0); ctx.lineTo(h.x + c * r1, h.y + sn * r1); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff';
      const cr = (h.big ? 9 : 6) * (1 - k * 0.7);
      ctx.beginPath(); ctx.moveTo(h.x - cr * 2.2, h.y); ctx.lineTo(h.x, h.y - cr * 0.5); ctx.lineTo(h.x + cr * 2.2, h.y); ctx.lineTo(h.x, h.y + cr * 0.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(h.x, h.y - cr * 1.6); ctx.lineTo(h.x + cr * 0.45, h.y); ctx.lineTo(h.x, h.y + cr * 1.6); ctx.lineTo(h.x - cr * 0.45, h.y); ctx.fill();
      if (h.big) { ctx.strokeStyle = h.c2 || h.c; ctx.lineWidth = 2 * (1 - k); ctx.beginPath(); ctx.arc(h.x, h.y, R * (0.3 + e), 0, 7); ctx.stroke(); }
      ctx.lineWidth = 1; ctx.lineCap = 'butt'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    } else if (h.type === 'boomfx') {
      const k = h.t / 0.35;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,200,120,${0.8 * (1 - k)})`; circ(ctx, h.x, h.y, h.r * (0.4 + k));
      ctx.fillStyle = `rgba(255,255,230,${1 - k * 2})`; if (k < 0.5) circ(ctx, h.x, h.y, h.r * 0.5 * (1 - k));
      ctx.strokeStyle = `rgba(255,120,60,${1 - k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, h.r * (0.6 + k * 1.2), 0, 7); ctx.stroke(); ctx.lineWidth = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }
}
const easeOut = k => 1 - Math.pow(1 - k, 3);
function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function drawTrail(h) {
  const k = h.t / h.dur, head = easeOut(Math.min(1, k / 0.42)), tail = easeOut(Math.max(0, (k - 0.12) / 0.75));
  const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; if (head <= tail) return;
  const A = a => h.a0 + (h.a1 - h.a0) * a, hot = hexRGB(h.hot), cold = hexRGB(h.cold), N = 16;
  ctx.save(); ctx.translate(h.x + h.face * h.ox, GROUND - h.z + h.oy); ctx.scale(h.face, h.sy); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1.25) / N, a0 = A(tail + (head - tail) * u0), a1 = A(tail + (head - tail) * Math.min(1, u1));
    const w = h.w * (0.25 + 0.75 * u0), c = cold.map((v, j) => Math.round(v + (hot[j] - v) * u0 * u0));
    ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${fade * (0.15 + 0.75 * u0)})`;
    const ccw = h.a1 < h.a0;
    ctx.beginPath(); ctx.arc(0, 0, h.r, a0, a1, ccw); ctx.arc(0, 0, h.r - w, a1, a0, !ccw); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = `rgba(255,255,255,${fade})`; ctx.lineWidth = 1.5 / Math.max(0.5, h.sy);
  ctx.beginPath(); ctx.arc(0, 0, h.r, A(tail + (head - tail) * 0.45), A(head), h.a1 < h.a0); ctx.stroke();
  ctx.restore(); ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 1;
}
function drawMoonwave(o, a) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.scale(Math.sign(o.vx), 1); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(-10, 0, 4, -10, 0, 46); g.addColorStop(0, 'rgba(200,225,255,.45)'); g.addColorStop(1, 'rgba(200,225,255,0)');
  ctx.fillStyle = g; ctx.fillRect(-56, -46, 92, 92);
  ctx.fillStyle = 'rgba(120,180,255,.55)'; ctx.beginPath(); ctx.arc(-18, 0, 38, -1.25, 1.25); ctx.arc(-30, 0, 33, 1.2, -1.2, true); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,207,.9)'; ctx.beginPath(); ctx.arc(-14, 0, 35, -1.15, 1.15); ctx.arc(-22, 0, 32, 1.1, -1.1, true); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-14, 0, 35, -0.9, 0.9); ctx.arc(-17, 0, 34, 0.88, -0.88, true); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawProj() {
  ctx.globalCompositeOperation = 'lighter';
  for (const o of G.proj) {
    if (o.type === 'bolt') { glowAt(o.x, o.y, 16, '77,157,255', 0.35); ctx.fillStyle = 'rgba(61,139,255,.6)'; circ(ctx, o.x, o.y, 7); ctx.fillStyle = '#8fd0ff'; circ(ctx, o.x, o.y, 4.5); ctx.fillStyle = '#fff'; circ(ctx, o.x, o.y, 2); }
    else if (o.type === 'ember') { glowAt(o.x, o.y, 16, '255,120,40', 0.35); ctx.fillStyle = 'rgba(255,90,30,.6)'; circ(ctx, o.x, o.y, 6); ctx.fillStyle = '#ffb23d'; circ(ctx, o.x, o.y, 4); ctx.fillStyle = '#fff2b0'; circ(ctx, o.x, o.y, 2); }
    else if (o.type === 'moonwave') {
      for (let i = 3; i >= 1; i--) drawMoonwave({ x: o.x - o.vx * 0.025 * i, y: o.y, vx: o.vx }, 0.22 / i);
      drawMoonwave(o, 1);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}
function glowAt(x, y, r, c, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
function drawParts() {
  for (const q of G.parts) {
    const a = q.life / q.max; ctx.globalAlpha = Math.min(1, a * 1.5);
    if (q.add) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = q.color; ctx.fillRect(SP(q.x), SP(q.y), q.size, q.size);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}
function drawNums() {
  ctx.textAlign = 'center';
  for (const n of G.nums) {
    const a = 1 - n.t / 0.9; ctx.globalAlpha = Math.max(0, a);
    ctx.font = n.big ? '700 15px "Pixelify Sans", monospace' : '600 12px "Pixelify Sans", monospace';
    const pop = n.t < 0.12 ? 1 + (n.big ? 0.6 : 0.35) * (1 - n.t / 0.12) : 1;
    const y = SP(n.y - 26 * easeOut(Math.min(1, n.t / 0.6)));
    ctx.save(); ctx.translate(n.x, y); ctx.scale(pop, pop);
    ctx.fillStyle = '#000'; ctx.fillText(n.v, 1, 1); ctx.fillStyle = n.c; ctx.fillText(n.v, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function drawBanner() {
  const B = G.banner; if (!B) return;
  const k = B.t / B.dur, a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
  ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = 'rgba(5,7,18,.6)'; ctx.fillRect(0, 96, W, 50);
  ctx.fillStyle = B.col || '#f3efe0'; ctx.fillRect(0, 96, W, 1); ctx.fillRect(0, 145, W, 1);
  ctx.textAlign = 'center'; ctx.font = '700 24px "Pixelify Sans", monospace';
  ctx.fillStyle = '#000'; ctx.fillText(B.text, W / 2 + 2, 126 + 2); ctx.fillStyle = B.col || '#f3efe0'; ctx.fillText(B.text, W / 2, 126);
  if (B.sub) { ctx.font = '400 11px "Pixelify Sans", monospace'; ctx.fillStyle = '#bfe6ff'; ctx.fillText(B.sub, W / 2, 140); }
  ctx.globalAlpha = 1;
}
function drawCombo() {
  if (G.combo < 2 || G.mode !== 'play') return;
  const k = Math.min(1, G.comboT / 2.4), r = G.combo >= 40 ? 'S' : G.combo >= 25 ? 'A' : G.combo >= 12 ? 'B' : G.combo >= 6 ? 'C' : 'D';
  const col = { S: '#ffcf5a', A: '#ff8a5a', B: '#d8b4ff', C: '#8fd0ff', D: '#c7d2f5' }[r];
  ctx.textAlign = 'left';
  ctx.font = '700 22px "Pixelify Sans", monospace'; ctx.fillStyle = '#000'; ctx.fillText(G.combo, 13, 77); ctx.fillStyle = col; ctx.fillText(G.combo, 12, 76);
  const w = ctx.measureText(G.combo).width;
  ctx.font = '600 10px "Pixelify Sans", monospace'; ctx.fillStyle = '#c7d2f5'; ctx.fillText('HITS', 16 + w, 76);
  ctx.font = '700 16px "Pixelify Sans", monospace'; ctx.fillStyle = col; ctx.fillText(r, 12, 94);
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(26, 88, 40, 3); ctx.fillStyle = col; ctx.fillRect(26, 88, 40 * k, 3);
}
function drawFog() {
  const T = STAGES[G.stage || 0];
  ctx.fillStyle = T.set === 'throne' ? 'rgba(255,120,60,.05)' : 'rgba(140,160,220,.05)';
  for (let i = 0; i < 4; i++) {
    const x = ((G.t * (6 + i * 4) + i * 170) % (W + 200)) - 100;
    ctx.beginPath(); ctx.ellipse(x, GROUND - 6 - i * 3, 90, 9, 0, 0, 7); ctx.fill();
  }
}
function drawRain() {
  if (STAGES[G.stage].amb !== 'rain') return;
  ctx.fillStyle = 'rgba(170,190,255,.35)';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 97.3 - G.t * 70) % (W + 40) + W + 40) % (W + 40) - 20, y = ((i * 131.7 + G.t * 430) % (H + 20)) - 10;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 5);
  }
  if (Math.random() < 0.5) { const x = Math.random() * W; part(x, GROUND - 1, -10, -30, 0.2, 'rgba(190,210,255,.7)', 1, 200); part(x, GROUND - 1, 10, -30, 0.2, 'rgba(190,210,255,.7)', 1, 200); }
}
function ambient() {
  const a = STAGES[G.stage || 0].amb;
  if (a === 'fireflies' && Math.random() < 0.06) part(rnd(0, W), GROUND - rnd(10, 140), rnd(-8, 8), rnd(-8, 8), rnd(2, 4), Math.random() < 0.5 ? '#d8ff7a' : '#ff9a5a', 1, 0, 1);
  else if (a === 'petals' && Math.random() < 0.12) part(rnd(0, W + 60), -4, rnd(-30, -10), rnd(12, 30), 8, pick(['#e8a0ff', '#ffc0e8', '#c9a0ff']), 2, 0, 0);
  else if (a === 'blue' && Math.random() < 0.15) part(rnd(0, W), GROUND - rnd(0, 20), rnd(-6, 6), rnd(-40, -15), rnd(1.5, 3), Math.random() < .5 ? '#4d9dff' : '#9fd6ff', 1, -3, 1);
  else if (a === 'embers' && Math.random() < 0.35) part(rnd(0, W), GROUND - rnd(0, 10), rnd(-10, 10), rnd(-60, -20), rnd(1.5, 3.5), pick(PAL.fire), 1, -4, 1);
}

/* ---------- player drawing ---------- */
function drawDet(p) {
  const r = detRect(p);
  const blink = p.inv > 0 && p.st !== 'special' && p.st !== 'transform' && p.st !== 'dodge' && p.st !== 'hurt' && ((G.t * 20) | 0) % 2;
  ctx.save();
  if (p.dead) { ctx.translate(p.x, GROUND); ctx.rotate(-p.face * p.ang); ctx.translate(-p.x, -GROUND); ctx.globalAlpha = Math.max(0.3, 1 - p.t * 0.3); }
  else if (p.rot) { const py = GROUND - p.z; ctx.translate(p.x, py); ctx.rotate(p.rot); ctx.translate(-p.x, -py); }
  if (blink) ctx.globalAlpha = 0.55;
  if (p.sq > 0 && !p.dead) { const py = GROUND - p.z, q = p.sq * p.sq; ctx.translate(p.x, py); ctx.scale(1 + 0.12 * q, 1 - 0.14 * q); ctx.translate(-p.x, -py); }
  ctx.translate(r.left + (p.face < 0 ? r.w : 0), r.top); if (p.face < 0) ctx.scale(-1, 1);
  const m = r.m;
  ctx.drawImage(IMG.det, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]);
  const hw = p.hurtT < 0.07 ? 1 : 0;
  if (hw) { ctx.globalAlpha = 0.9; ctx.drawImage(IMG.detW, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); }
  else if (p.flash > 0) { ctx.globalAlpha = p.flash * 0.5; ctx.drawImage(IMG.detR, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); }
  if (p.st === 'transform') { ctx.globalAlpha = Math.min(1, p.t / 0.45); ctx.drawImage(IMG.detW, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); }
  if (p.st === 'dodge') { ctx.globalAlpha = 0.3 * (1 - Math.min(1, p.t / 0.28)); ctx.drawImage(IMG.detG, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); }
  ctx.restore();
}
function drawRonin(p) {
  const m = roninM(p), y = GROUND - p.z;
  const blink = p.inv > 0 && !['transform', 'revert', 'dodge', 'ratk', 'seal', 'dive'].includes(p.st) && ((G.t * 20) | 0) % 2;
  // soft moonlight aura
  const a = 0.14 + Math.sin(G.t * 4) * 0.05;
  const gr = ctx.createRadialGradient(p.x, y - 55, 8, p.x, y - 55, 70); gr.addColorStop(0, `rgba(220,235,255,${a})`); gr.addColorStop(1, 'rgba(220,235,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(p.x - 75, y - 130, 150, 140);
  let rot = p.rot || 0, alpha = blink ? 0.55 : 1;
  if (p.dead) { rot = -p.face * p.ang; alpha = Math.max(0.3, 1 - p.t * 0.3); }
  let white = p.hurtT < 0.07 ? 0.85 : 0;
  if (p.st === 'transform') white = Math.max(0, 1 - p.t / 0.45);
  if (p.st === 'revert') white = Math.min(1, p.t / 0.44);
  if (p.st === 'dodge') white = 0.15;
  spr('ronin', m, p.x, y, p.face, { alpha, rot, white, red: white > 0.5 ? 0 : p.flash * 0.28 });
}
function drawGhosts() {
  for (const g of G.ghosts) {
    const a = 0.45 * (1 - g.t / 0.25); if (a <= 0) continue;
    if (g.key) { spr(g.key, g.m, g.x, GROUND - g.z, g.face, { alpha: a, img: IMG[g.key + 'G'] }); continue; }
    const r = detRect(g, g.anim, g.ai), m = r.m;
    ctx.save(); ctx.globalAlpha = a;
    if (g.rot) { const py = GROUND - g.z; ctx.translate(g.x, py); ctx.rotate(g.rot); ctx.translate(-g.x, -py); }
    ctx.translate(r.left + (g.face < 0 ? r.w : 0), r.top); if (g.face < 0) ctx.scale(-1, 1);
    ctx.drawImage(IMG.detG, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); ctx.restore();
  }
}

/* ---------- render ---------- */
function render() {
  ctx.setTransform(RS, 0, 0, RS, 0, 0); ctx.imageSmoothingEnabled = false;
  if (!G.bg) { G.bg = makeBG(); G.bgW = W; }
  ctx.fillStyle = '#07080f'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  { // smooth, decaying camera shake + directional kick + zoom punch
    const t = G.t, s = G.shake;
    const sx = s > 0.05 ? (Math.sin(t * 61) + Math.sin(t * 37.3 + 2) * 0.7) / 1.7 * s : 0, sy = s > 0.05 ? (Math.sin(t * 53.1 + 1) + Math.sin(t * 29.7) * 0.7) / 1.7 * s * 0.8 : 0;
    ctx.translate(SP(sx + G.kx), SP(sy));
    if (G.zoom > 0.001 && G.zf) { const f = G.zf; ctx.translate(f.x, f.y); ctx.scale(1 + G.zoom, 1 + G.zoom); ctx.translate(-f.x, -f.y); }
  }
  const par = G.p ? SP(-(G.p.x - W / 2) * 0.04) : 0;
  ctx.drawImage(G.bg, -20 + par, 0);
  for (const [lx, ly, c] of lights()) {
    const f = 0.22 + Math.sin(G.t * 9 + lx) * 0.04 + Math.random() * 0.03;
    const gr = ctx.createRadialGradient(lx + par, ly, 2, lx + par, ly, 46); gr.addColorStop(0, c + f + ')'); gr.addColorStop(1, c + '0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(lx + par - 46, ly - 46, 92, 92); ctx.globalCompositeOperation = 'source-over';
    if (STAGES[G.stage].set === 'throne') flameAt(lx + par, ly + 2);
  }
  if (G.moonFlare > 0) {
    const mx = W * 0.7, my = 58, gr = ctx.createRadialGradient(mx, my, 20, mx, my, 130);
    gr.addColorStop(0, `rgba(255,250,225,${0.45 * G.moonFlare})`); gr.addColorStop(1, 'rgba(255,250,225,0)');
    ctx.fillStyle = gr; ctx.fillRect(mx - 130, my - 130, 260, 260);
  }
  drawFog();
  drawHaz(false);
  if (G.boss) drawBoss(G.boss);
  for (const m of G.mobs) if (!m.dead) drawImp(m);
  drawGhosts();
  const p = G.p;
  if (p && G.mode !== 'menu') {
    ctx.fillStyle = 'rgba(0,0,10,.4)'; ctx.beginPath(); ctx.ellipse(p.x, GROUND + 1, (p.form === 'ronin' ? 18 : 12) * (1 - Math.min(0.5, p.z / 150)), 3, 0, 0, 7); ctx.fill();
    if (p.form === 'ronin') drawRonin(p); else drawDet(p);
  } else if (p) { drawDet(p); }
  drawHaz(true); drawProj(); drawParts(); drawRain(); drawNums(); drawBanner();
  ctx.restore();
  drawCombo();
  if (G.flash > 0) { ctx.globalAlpha = Math.min(1, G.flash); ctx.fillStyle = G.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,8,.45)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (G.p && G.p.hp < 30 && G.mode === 'play' && !G.p.dead) { ctx.fillStyle = `rgba(255,30,60,${0.08 + Math.sin(G.t * 6) * 0.05})`; ctx.fillRect(0, 0, W, H); }
}
function flameAt(x, y) { ctx.globalCompositeOperation = 'lighter'; flame(x, y, 10, 14, G.t + x, 'fire'); ctx.globalCompositeOperation = 'source-over'; }
