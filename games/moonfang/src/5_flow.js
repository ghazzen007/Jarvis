
/* ---------- HUD ---------- */
const hudEls = { php: $('php'), phpb: $('phpb'), bhp: $('bhp'), bhpb: $('bhpb'), pm: $('pmeter'), mbar: $('mbar'), bW: $('bW'), bS: $('bS'), bD: $('bD'), bname: $('bname'), bossbox: $('bossbox') };
let hudCache = '';
function bossFrac() {
  if (G.boss) return { f: G.boss.hp / G.boss.max, name: G.boss.def ? G.boss.def.name : 'Wraith of the Blue Pyre' };
  if (G.waves) {
    const tot = G.mobs.reduce((s, m) => s + m.max, 0) || 1, cur = G.mobs.reduce((s, m) => s + Math.max(0, m.dead ? 0 : m.hp), 0);
    return { f: cur / tot, name: `Ember Imps · wave ${Math.max(1, G.wave + 1)}/${G.waves.length}` };
  }
  return { f: 0, name: '' };
}
function hud() {
  const p = G.p; if (!p || G.mode === 'menu') return;
  const B = bossFrac();
  const ph = p.hp / p.max, m = p.meter / 100;
  const cdS = p.form === 'human' ? Math.max(0, p.cd / 3.6) : Math.max(0, p.cd / 2.0);
  const cdW = p.form === 'human' ? 0 : Math.max(0, p.hcd / 9);
  const cdD = Math.max(0, p.dcd / 0.55);
  const key = [ph.toFixed(3), B.f.toFixed(3), B.name, m.toFixed(3), cdS.toFixed(2), cdW.toFixed(2), cdD.toFixed(2), p.form].join();
  if (key === hudCache) return; hudCache = key;
  hudEls.php.style.transform = `scaleX(${ph})`; hudEls.phpb.style.transform = `scaleX(${ph})`;
  hudEls.bhp.style.transform = `scaleX(${B.f})`; hudEls.bhpb.style.transform = `scaleX(${B.f})`;
  if (hudEls.bname.textContent !== B.name) hudEls.bname.textContent = B.name;
  hudEls.pm.style.transform = `scaleX(${m})`;
  hudEls.mbar.classList.toggle('full', p.form === 'human' && m >= 1);
  hudEls.bS.style.setProperty('--cd', cdS);
  hudEls.bW.style.setProperty('--cd', cdW);
  hudEls.bD.style.setProperty('--cd', cdD);
  hudEls.bW.classList.toggle('ready', p.form === 'human' && m >= 1);
  hudEls.bW.classList.toggle('off', p.form === 'human' && m < 1);
}

/* ---------- flow ---------- */
function show(id, on) { $(id).classList.toggle('on', on); }
function save() { try { localStorage.setItem('moonfang2-progress', String(progress)); } catch (e) {} }
function buildChapters() {
  const el = $('chs'); el.innerHTML = '';
  STAGES.forEach((s, i) => {
    const b = document.createElement('button'); b.className = 'ch' + (i < progress ? ' done' : '');
    b.innerHTML = `<span>${['I', 'II', 'III', 'IV', 'V'][i]}</span>${s.name}`;
    b.disabled = i > progress;
    b.setAttribute('aria-label', `Chapter ${i + 1}: ${s.name}` + (i > progress ? ' (locked)' : ''));
    b.addEventListener('click', () => startRun(i));
    el.appendChild(b);
  });
  const c = $('bCont'); c.style.display = progress > 0 && progress < STAGES.length ? '' : 'none';
  c.textContent = `Continue: ${STAGES[Math.min(progress, STAGES.length - 1)].name}`;
}
function startRun(i) {
  G.run = { start: i, time: 0, hits: 0, score: 0, ranks: [] };
  startChapter(i, null);
}
function startChapter(i, keep) {
  audio(); if (AC && AC.state === 'suspended') AC.resume();
  try { const el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement && matchMedia('(pointer:coarse)').matches) el.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  G.stage = i; G.bg = null; layout();
  G.p = newPlayer(keep); G.parts = []; G.nums = []; G.proj = []; G.haz = []; G.mobs = []; G.ghosts = [];
  G.time = 0; G.hitsTaken = 0; G.slow = 1; G.moonFlare = 0; G.flash = 0; G.combo = 0; G.comboT = 0; G.maxCombo = 0; G.score = 0; G.clearT = 0; G.stop = 0;
  G.p.x = Math.round(W * 0.2);
  G.boss = null; G.waves = null;
  if (i === 0) { G.waves = [[0, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0, 0], [0, 1, 0]]; G.wave = -1; G.waveT = 1.6; }
  else if (i === 1) G.boss = newActor(VANCE);
  else if (i === 2) G.boss = newActor(RAVEN);
  else if (i === 3) G.boss = newWraith();
  else G.boss = newActor(LEONIS);
  if (G.boss) G.boss.x = Math.round(W * 0.75);
  const T = STAGES[i];
  setUI('human');
  $('stg').textContent = `Ch. ${i + 1} · ${T.name}`;
  hudEls.bossbox.className = T.bar;
  G.mode = 'play'; musicOn = true; hudCache = ''; beatN = 0;
  show('menu', false); show('end', false); show('pause', false);
  $('hud').classList.add('on'); $('lp').classList.add('on'); $('rp').classList.add('on');
  banner(T.boss.toUpperCase(), T.title, 2.8, T.bar === 'fire' ? '#ffcf8a' : T.bar === 'violet' ? '#e2c8ff' : '#f3efe0');
}
function rankOf() {
  const pts = 100 - G.hitsTaken * 7 + Math.min(G.maxCombo, 40) * 0.8 - Math.max(0, G.time - 70) * 0.4;
  return pts >= 105 ? 'S' : pts >= 88 ? 'A' : pts >= 70 ? 'B' : pts >= 50 ? 'C' : 'D';
}
function chapterClear() {
  if (G.mode !== 'play') return;
  G.mode = 'end'; musicOn = false; snd('win');
  const i = G.stage, r = rankOf();
  progress = Math.max(progress, i + 1); save();
  if (G.run) { G.run.time += G.time; G.run.hits += G.hitsTaken; G.run.score += Math.round(G.score); G.run.ranks.push(r); }
  const last = i === STAGES.length - 1;
  $('endT').textContent = last ? 'The Cinder King falls' : 'Chapter clear';
  $('endR').textContent = r;
  $('endS').innerHTML = `${STAGES[i].name}<br>Time ${G.time.toFixed(1)}s · hits taken ${G.hitsTaken} · best combo ${G.maxCombo}<br>Score ${Math.round(G.score).toLocaleString()}` +
    (last && G.run ? `<br><br>Hunt complete from chapter ${G.run.start + 1}: ${G.run.time.toFixed(0)}s · ranks ${G.run.ranks.join(' ')} · total ${G.run.score.toLocaleString()}<br>The moon sets. The detective lights a cigarette with the last ember.` : '');
  const keep = { hp: Math.min(G.p.max, G.p.hp + 45), meter: G.p.form === 'ronin' ? 40 : G.p.meter };
  const btns = $('endB'); btns.innerHTML = '';
  if (!last) mkBtn(btns, `Next: ${STAGES[i + 1].name}`, 'go', () => startChapter(i + 1, keep));
  else mkBtn(btns, 'Hunt again', 'go', () => startRun(0));
  mkBtn(btns, 'Menu', 'go ghost', toMenu);
  $('lp').classList.remove('on'); $('rp').classList.remove('on');
  setTimeout(() => show('end', true), 300);
}
function endChapter(won) {
  if (won) return chapterClear();
  if (G.mode !== 'play') return;
  G.mode = 'end'; musicOn = false;
  const i = G.stage, B = bossFrac();
  $('endT').textContent = 'You fell';
  $('endR').textContent = '';
  const tips = ['Dodge just before a hit lands for a PERFECT: slow motion and moon energy.', 'Jump over ground fire waves. Dodge through what you cannot jump.', 'Keep the combo alive: it fills the moon bar faster and can crit.', 'Bosses flash red right before they strike.', 'As the Moon Ronin, SEAL heals, clears projectiles and interrupts casts.', 'Chain HIT three times as the Moon Ronin: rising cut, kick, then a heavy overhead.'];
  const t2 = { 1: 'Vance winds up before his rushing knee. Step back, then punish.', 2: 'Raven\u2019s clones cannot be jumped: dodge through them.', 3: 'The Wraith teleports when you hug it. Mind the floor fire.', 4: 'Leonis cannot turn while he breathes fire. Get behind him.' }[i];
  $('endS').innerHTML = `${B.name} had ${Math.round(B.f * 100)}% left.<br>${t2 || pick(tips)}`;
  const btns = $('endB'); btns.innerHTML = '';
  const keep = G.run && G.run.start < i ? { hp: 100, meter: 0 } : null;
  mkBtn(btns, 'Retry chapter', 'go', () => startChapter(i, keep));
  mkBtn(btns, 'Menu', 'go ghost', toMenu);
  $('lp').classList.remove('on'); $('rp').classList.remove('on');
  show('end', true);
}
function mkBtn(parent, text, cls, fn) { const b = document.createElement('button'); b.className = cls; b.textContent = text; b.addEventListener('click', fn); parent.appendChild(b); }
function toMenu() {
  G.mode = 'menu'; G.p = null; G.boss = null; G.haz = []; G.proj = []; G.mobs = []; G.ghosts = []; G.banner = null; G.waves = null; musicOn = false;
  G.stage = 4; G.bg = null;
  if (AC) AC.resume();
  show('pause', false); show('end', false); show('menu', true); buildChapters();
  $('hud').classList.remove('on'); $('lp').classList.remove('on'); $('rp').classList.remove('on');
}
function togglePause() {
  if (G.mode === 'play') { G.mode = 'pause'; show('pause', true); if (AC) AC.suspend(); }
  else if (G.mode === 'pause') { G.mode = 'play'; show('pause', false); if (AC) AC.resume(); last = performance.now(); }
}
$('bNew').addEventListener('click', () => startRun(0));
$('bCont').addEventListener('click', () => startRun(Math.min(progress, STAGES.length - 1)));
$('bMenu').addEventListener('click', toMenu);
$('bResume').addEventListener('click', togglePause);
$('bQuit').addEventListener('click', () => { G.mode = 'play'; startChapter(G.stage, null); });
$('bPause').addEventListener('click', togglePause);
$('bMute').addEventListener('click', () => { audio(); muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; $('bMute').style.opacity = muted ? 0.45 : 1; });
/* fullscreen + landscape lock (phones); hidden where the browser or frame does not allow it */
function goFull() {
  audio();
  const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
  if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (!rq) return;
  Promise.resolve(rq.call(el, { navigationUI: 'hide' })).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} setTimeout(layout, 300); }).catch(() => {});
}
for (const id of ['bFull', 'bFull2']) {
  const b = $(id); if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) b.style.display = 'none';
  b.addEventListener('click', goFull);
}
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('bFull2').style.display = 'none';
/* offline play when served as an installed web app */
if ('serviceWorker' in navigator && location.protocol === 'https:' && /\/moonfang\/?/.test(location.pathname)) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('fullscreenchange', () => setTimeout(layout, 200));
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') togglePause(); });

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  if (G.mode !== 'pause') step(dt);
  render(); hud(); music();
  requestAnimationFrame(frame);
}
function step(dt) {
  G.t += dt;
  G.shake = Math.max(0, G.shake - dt * 22); G.zoom = Math.max(0, G.zoom - dt * 0.3); G.kx *= Math.pow(0.0005, dt); G.flash = Math.max(0, G.flash - dt * 2.5);
  if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.dur) G.banner = null; }
  for (const q of G.parts) { q.life -= dt; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const n of G.nums) n.t += dt; G.nums = G.nums.filter(n => n.t < 0.9);
  for (const g of G.ghosts) g.t += dt; G.ghosts = G.ghosts.filter(g => g.t < 0.25);
  ambient();
  if (G.mode === 'menu') { menuDemo(dt); return; }
  if (G.stop > 0) { G.stop -= dt; return; }
  const p = G.p, b = G.boss;
  const bossDying = b && b.st === 'dying';
  if (G.slow < 1 && p.st !== 'transform' && !p.dead && !bossDying) G.slow = Math.min(1, G.slow + dt * 2);
  const sdt = dt * G.slow;
  if (G.mode === 'play' && !p.dead && !bossDying) G.time += dt;
  if (G.comboT > 0) { G.comboT -= sdt; if (G.comboT <= 0) G.combo = 0; }
  updatePlayer(p, p.st === 'transform' ? dt : sdt);
  if (p.st !== 'transform') {
    if (b) updateBoss(b, bossDying ? dt : sdt);
    for (const m of G.mobs) if (!m.dead) updateImp(m, sdt);
    G.mobs = G.mobs.filter(m => !m.dead);
    updateHaz(sdt);
    if (G.waves && G.mode === 'play') waves(sdt);
  }
  if (p.form === 'human' && p.meter < 100 && G.mode === 'play' && !bossDying) p.meter = Math.min(100, p.meter + sdt * 1.2);
}
function waves(dt) {
  if (G.mobs.length) return;
  if (G.wave >= G.waves.length - 1) {
    if (!G.clearT) { G.clearT = 1.6; banner('THE GATE IS QUIET', 'the imps are ash', 2); G.slow = 0.4; G.score += 1000; }
    G.clearT -= dt; if (G.clearT <= 0.01) chapterClear();
    return;
  }
  G.waveT -= dt;
  if (G.waveT <= 0) {
    G.wave++; G.waveT = 1.4;
    const list = G.waves[G.wave];
    if (G.wave > 0) banner(`WAVE ${G.wave + 1}`, G.wave === G.waves.length - 1 ? 'a big one crawls out' : '', 1.4, '#ffcf8a');
    list.forEach((e, k) => { const side = k % 2 ? -1 : 1; const x = clamp(G.p.x + side * rnd(110, 190), 30, W - 30); G.mobs.push(newImp(x, e)); });
  }
}
function menuDemo(dt) {
  if (!G.p) {
    G.p = newPlayer(); G.boss = newActor(LEONIS); G.boss.st = 'idle'; G.boss.alpha = 1; G.boss.cd = 1e9; G.boss.cur = 'idle';
  }
  const p = G.p, b = G.boss;
  p.x = Math.round(W * 0.3); b.x = Math.round(W * 0.72); b.face = -1; p.face = 1;
  stepSeq(b, dt); stepAnim(p, dt);
  if (Math.random() < 0.5) part(b.x + rnd(-24, 24), GROUND - rnd(0, 90), rnd(-8, 8), rnd(-60, -25), rnd(0.5, 0.9), pick(PAL.fire), 1, -10, 1);
}

/* ---------- boot ---------- */
async function boot() {
  try { progress = +localStorage.getItem('moonfang2-progress') || 0; } catch (e) {}
  const [det, ronin, boss, lion, raven, brawler, imp] = await Promise.all([load(AS.det), load(AS.ronin.img), load(AS.boss), load(AS.lion.img), load(AS.raven.img), load(AS.brawler.img), load(AS.imp.img)]);
  IMG = { det, ronin, boss, lion, raven, brawler, imp,
    detW: tint(det, '#fff'), detR: tint(det, '#ff4060'), detG: tint(det, '#6fa8ff'),
    roninW: tint(ronin, '#fff'), roninR: tint(ronin, '#ff4060'), roninG: tint(ronin, '#bfe6ff'),
    bossW: tint(boss, '#fff'),
    lionW: tint(lion, '#fff'), lionR: tint(lion, '#ff3a10'), lionG: tint(lion, '#ff7a2a'),
    ravenW: tint(raven, '#fff'), ravenR: tint(raven, '#ff2a50'), ravenG: tint(raven, '#9a5cff'),
    brawlerW: tint(brawler, '#fff'), brawlerR: tint(brawler, '#ff3040'), brawlerG: tint(brawler, '#ffb070'),
    impW: tint(imp, '#fff'), impR: tint(imp, '#ffe0a0') };
  try { await document.fonts.load('600 12px "Pixelify Sans"'); } catch (e) {}
  G.stage = 4; layout(); buildChapters();
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
}
window.__G = G;
window.__dbg = { startChapter, startRun, G, press, keys };
boot();
}
