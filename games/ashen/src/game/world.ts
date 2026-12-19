import * as THREE from 'three';
import { ARENA_W, FEEL, GROUND, PLAYER as PC } from '../config';
import { clamp, damp, lerp, overlap, rnd, type Box } from '../core/math';
import { sfx, setMusic } from '../core/audio';
import type { Input } from '../core/input';
import { Stage, CanvasLayer } from '../render/stage';
import { PixelSprite, type Frame } from '../render/sprite';
import { Background, BRAZIERS } from '../render/background';
import { Effects, flame, type View } from './fx';
import { Player, type PlayerEvents } from './player';
import { Boss, type BossWorld } from './boss';
import type { BossFrame, HitDef } from './data';

interface GroundFire { x: number; dir: number; speed: number; life: number; t: number; hit: boolean }
interface Pillar { x: number; delay: number; t: number; hit: boolean; boomed: boolean }
interface Fireball { x: number; dir: number; f: BossFrame; t: number; hit: boolean; sprite: PixelSprite }
interface Ghost { f: Frame; x: number; y: number; dir: number; life: number }

export interface Hud {
  banner(title: string, sub: string): void;
  combo(n: number): void;
  end(won: boolean, stats: { time: number; maxCombo: number; taken: number }): void;
}

function radialTex(c0: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

export class World implements PlayerEvents, BossWorld {
  player = new Player();
  boss = new Boss();
  fx = new Effects();
  mode: 'title' | 'play' | 'over' = 'title';
  time = 0; clock = 0; stop = 0; trauma = 0; timeScale = 1;
  comboN = 0; comboT = 0; maxCombo = 0; taken = 0;
  cam = 0; pcam = 0;
  private bossWhite = 0;            // hit flash, counted in real time so hitstop never stretches it
  private fires: GroundFire[] = [];
  private pillars: Pillar[] = [];
  private balls: Fireball[] = [];
  private ghosts: Ghost[] = [];
  private bg: Background;
  private glow = new CanvasLayer(30, true);
  private front = new CanvasLayer(31, false);
  private heroSpr: PixelSprite;
  private bossSpr: PixelSprite;
  private ghostSpr: PixelSprite[] = [];
  private ballPool: PixelSprite[] = [];
  private shadowP: THREE.Mesh;
  private shadowB: THREE.Mesh;
  private bossLight: THREE.Mesh;
  private brazierLights: THREE.Mesh[] = [];
  private ended = false;

  constructor(private stage: Stage, private input: Input, heroTex: THREE.Texture, private bossTex: THREE.Texture, private hud: Hud) {
    const s = stage.scene;
    this.bg = new Background(s);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthTest: false });
    const circle = new THREE.CircleGeometry(1, 24);
    this.shadowP = new THREE.Mesh(circle, shadowMat); this.shadowP.renderOrder = 8;
    this.shadowB = new THREE.Mesh(circle, shadowMat); this.shadowB.renderOrder = 8;
    const warm = radialTex('rgba(255,140,60,0.55)');
    this.bossLight = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: warm, transparent: true, blending: THREE.AdditiveBlending, depthTest: false }));
    this.bossLight.renderOrder = 7;
    for (const bx of BRAZIERS) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: warm, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, opacity: 0.6 }));
      m.renderOrder = 6; m.position.set(bx, GROUND + 56, 0); this.brazierLights.push(m); s.add(m);
    }
    this.bossSpr = new PixelSprite(bossTex, 10);
    this.heroSpr = new PixelSprite(heroTex, 13);
    for (let i = 0; i < 8; i++) { const g = new PixelSprite(heroTex, 12); g.setTint('#ff3d5a', 0.85); g.hide(); this.ghostSpr.push(g); s.add(g.mesh); }
    s.add(this.shadowP, this.shadowB, this.bossLight, this.bossSpr.mesh, this.heroSpr.mesh, this.glow.mesh, this.front.mesh);
    this.resize();
  }

  resize() { const { W, H } = this.stage; this.bg.build(W, H); this.glow.size(W, H); this.front.size(W, H); }

  reset() {
    for (const b of this.balls) { this.stage.scene.remove(b.sprite.mesh); this.ballPool.push(b.sprite); }
    this.player = new Player(); this.boss = new Boss();
    this.fires = []; this.pillars = []; this.balls = []; this.ghosts = []; this.fx = new Effects();
    this.time = 0; this.stop = 0; this.trauma = 0; this.timeScale = 1; this.comboN = 0; this.comboT = 0; this.maxCombo = 0; this.taken = 0; this.ended = false;
    this.cam = this.pcam = this.camTarget();
    this.input.clear();
  }

  // ---------- events from player ----------
  attackHit(p: Player, hit: HitDef, box: Box) {
    const b = this.boss;
    if (b.st === 'dead' || !overlap(box, b.hurtBox())) return;
    const dir = p.face;
    b.takeHit(hit.dmg, hit.poise, dir);
    const hx = dir > 0 ? Math.max(box.x0, b.x - 30) : Math.min(box.x1, b.x + 30);
    const hy = clamp((box.y0 + box.y1) / 2 + 8, GROUND + 30, GROUND + 120);
    const heavy = hit.weight === 'heavy', med = hit.weight === 'med';
    this.stop = heavy ? FEEL.hitstopHeavy : med ? FEEL.hitstopMed : FEEL.hitstopLight;
    this.bossWhite = (heavy ? 4 : 2) / 60;
    this.trauma = Math.min(1, this.trauma + (heavy ? FEEL.shakeHeavy : med ? 0.26 : FEEL.shakeLight));
    (heavy ? sfx.hitHeavy : sfx.hit)();
    const steel = hit.tag === 'blade' || hit.tag === 'palm';
    const cols = steel ? ['#ffffff', '#cfe0ff', '#9a8cff', '#6f63ff'] : ['#fff6d8', '#ffd36b', '#ff9a3c'];
    this.fx.spark(hx, hy, dir, heavy ? 16 : med ? 12 : 9, steel ? '#e6eeff' : '#fff6d8');
    if (steel) this.fx.smear(hx + dir * 10, hy, dir, heavy ? 34 : 24, '#dfe8ff');
    this.fx.hitBurst(hx, hy, dir, heavy ? 12 : med ? 9 : 6, cols, heavy ? 260 : 190);
    if (hit.tag === 'ember' || (heavy && !steel)) this.fx.embers(hx, hy, heavy ? 14 : 8, 8);
    if (hit.tag === 'slam') { this.fx.dust(p.x + dir * 20, GROUND, 14, dir); this.fx.ring(p.x + dir * 24, GROUND + 2, 80, '#b9a8ff'); this.fx.burst(p.x + dir * 24, GROUND + 6, 10, cols, 160, 0.35); }
    if (hit.tag === 'palm') { this.fx.ring(hx, hy, 46, '#a99bff'); this.fx.burst(hx, hy, 14, cols, 220, 0.4, 0); }
    this.fx.num(hx + rnd(-6, 6), hy + 14, hit.dmg, heavy ? '#ffd36b' : '#ffffff', heavy);
    this.comboN++; this.comboT = FEEL.comboWindow; this.maxCombo = Math.max(this.maxCombo, this.comboN); this.hud.combo(this.comboN);
    if (heavy) p.vx -= dir * 60;
    if ((b.st as string) === 'dead') { this.timeScale = 0.3; this.trauma = 1; this.hud.banner('SCARFACE FALLS', ''); setMusic(false); }
  }
  dust(x: number, y: number, n: number, dir: number) { this.fx.dust(x, y, n, dir); }
  ghost(p: Player) {
    const f = p.frame;
    this.ghosts.push({ f, x: p.x, y: GROUND + p.z, dir: p.face, life: 0.2 });
    if (this.ghosts.length > this.ghostSpr.length) this.ghosts.shift();
  }

  // ---------- events from boss ----------
  get px() { return this.player.x; }
  get pz() { return this.player.z; }
  hitPlayer(dmg: number, box: Box, fromX: number) {
    const p = this.player;
    if (this.mode !== 'play' || p.st === 'dead' || p.invulnerable) return false;
    if (!overlap(p.hurtBox(), box)) return false;
    p.hurt(dmg, fromX); this.taken += dmg;
    this.stop = 0.06; this.trauma = Math.min(1, this.trauma + 0.38); sfx.hurt();
    this.fx.hitBurst(p.x, GROUND + p.z + 55, p.x >= fromX ? 1 : -1, 10, ['#ff5d6c', '#ffd36b', '#fff'], 180);
    this.fx.num(p.x, GROUND + p.z + 104, dmg, '#ff6b7a');
    this.comboN = 0; this.hud.combo(0);
    if (p.hp <= 0) { this.timeScale = 0.35; sfx.lose(); setMusic(false); this.hud.banner('YOU FELL', ''); }
    return true;
  }
  groundFire(x: number, dir: number, speed: number, life: number) { this.fires.push({ x, dir, speed, life, t: 0, hit: false }); }
  pillar(x: number, delay: number) { this.pillars.push({ x: clamp(x, 30, ARENA_W - 30), delay, t: 0, hit: false, boomed: false }); }
  fireball(x: number, dir: number, f: BossFrame) {
    const sprite = this.ballPool.pop() ?? new PixelSprite(this.bossTex, 14);
    this.stage.scene.add(sprite.mesh);
    this.balls.push({ x, dir, f, t: 0, hit: false, sprite }); sfx.fire();
  }
  shake(v: number) { this.trauma = Math.min(1, this.trauma + v); }
  embers(x: number, y: number, n: number, spread: number) { this.fx.embers(x, y, n, spread); }
  ring(x: number, y: number, size: number) { this.fx.ring(x, y, size); }
  banner(t: string, s: string) { this.hud.banner(t, s); }

  // ---------- simulation ----------
  private camTarget() {
    const W = this.stage.W, p = this.player, b = this.boss;
    const t = lerp(p.x, b.x, 0.36) + p.face * 18;
    return clamp(t, W / 2, ARENA_W - W / 2);
  }

  step(dt: number) {
    this.input.time += dt;
    this.clock += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    this.bossWhite -= dt;
    const sdt = dt * this.timeScale;
    this.fx.update(sdt, this.cam - this.stage.W / 2, this.stage.W);
    for (const g of this.ghosts) g.life -= dt; this.ghosts = this.ghosts.filter(g => g.life > 0);
    if (this.mode === 'title') { this.titleIdle(dt); return; }
    if (this.stop > 0) { this.stop -= dt; return; }
    const p = this.player, b = this.boss;
    if (this.mode === 'play' && p.st !== 'dead' && b.st !== 'dead') this.time += dt;
    p.update(sdt, this.input, b.x, this);
    b.update(sdt, this);
    this.bodyPush();
    this.hazards(sdt);
    this.comboT -= dt; if (this.comboT <= 0 && this.comboN) { this.comboN = 0; this.hud.combo(0); }
    this.pcam = this.cam; this.cam = damp(this.cam, this.camTarget(), 5, dt);
    if (!this.ended && this.mode === 'play') {
      if (b.st === 'dead' && b.deadT > 2.4) this.finish(true);
      else if (p.st === 'dead' && p.deadT > 1.0) this.finish(false);
    }
    if (this.timeScale < 1 && (b.deadT > 0.9 || p.deadT > 0.6)) this.timeScale = Math.min(1, this.timeScale + dt * 1.5);
  }

  private finish(won: boolean) {
    this.ended = true; this.mode = 'over';
    if (won) sfx.win();
    this.hud.end(won, { time: this.time, maxCombo: this.maxCombo, taken: this.taken });
  }

  private titleIdle(dt: number) {
    const p = this.player, b = this.boss;
    p.px = p.x = this.stage.W * 0.5 - 60 + 0; b.px = b.x = this.stage.W * 0.5 + 120;
    b.face = -1; if (b.clipName !== 'idle') b.play('idle');
    b.ft += dt * 1000; while (b.ft >= b.clip.ms[b.fi]) { b.ft -= b.clip.ms[b.fi]; b.fi = (b.fi + 1) % b.clip.frames.length; }
    p.ft += dt * 1000; while (p.ft >= p.clip.ms[p.fi]) { p.ft -= p.clip.ms[p.fi]; p.fi = (p.fi + 1) % p.clip.frames.length; }
    this.cam = this.pcam = clamp(this.stage.W / 2, this.stage.W / 2, ARENA_W - this.stage.W / 2);
  }

  private bodyPush() {
    const p = this.player, b = this.boss;
    if (b.st === 'dead' || b.st === 'charge' || b.st === 'leap' || p.z > 118) return;
    const min = PC.bodyHalf + 40, dx = p.x - b.x;
    if (Math.abs(dx) < min) {
      const side = dx === 0 ? -b.face : Math.sign(dx);
      p.x = b.x + side * min;
      if (p.x < 18 || p.x > ARENA_W - 18) { p.x = clamp(p.x, 18, ARENA_W - 18); b.x = p.x - side * min; }
    }
  }

  private hazards(dt: number) {

    for (const f of this.fires) {
      f.t += dt; f.x += f.dir * f.speed * dt;
      if (Math.random() < 0.8) this.fx.embers(f.x, GROUND + 14, 1, 8);
      if (!f.hit && f.t > 0.05 && this.hitPlayer(10, { x0: f.x - 13, x1: f.x + 13, y0: GROUND, y1: GROUND + 24 }, f.x - f.dir * 30)) f.hit = true;
    }
    this.fires = this.fires.filter(f => f.t < f.life && f.x > -30 && f.x < ARENA_W + 30);
    for (const q of this.pillars) {
      q.t += dt; const k = q.t - q.delay;
      if (k > 0.75 && !q.boomed) { q.boomed = true; sfx.fire(); this.trauma = Math.min(1, this.trauma + 0.15); }
      if (k > 0.75 && k < 1.25 && !q.hit && this.hitPlayer(14, { x0: q.x - 15, x1: q.x + 15, y0: GROUND, y1: GROUND + 130 }, q.x)) q.hit = true;
      if (k > 0.75 && k < 1.25 && Math.random() < 0.9) this.fx.embers(q.x, GROUND + rnd(20, 120), 1, 10);
    }
    this.pillars = this.pillars.filter(q => q.t - q.delay < 1.4);
    for (const fb of this.balls) {
      fb.t += dt; fb.x += fb.dir * 300 * dt;
      const w = fb.f.w * 0.36, h = fb.f.h * 0.75;
      if (!fb.hit && this.hitPlayer(18, { x0: fb.x - w, x1: fb.x + w, y0: GROUND, y1: GROUND + h }, fb.x - fb.dir * 40)) fb.hit = true;
      if (Math.random() < 0.9) this.fx.embers(fb.x - fb.dir * w, GROUND + rnd(10, h), 2, 6);
    }
    for (const fb of this.balls) if (fb.x < -120 || fb.x > ARENA_W + 120) { this.stage.scene.remove(fb.sprite.mesh); this.ballPool.push(fb.sprite); }
    this.balls = this.balls.filter(fb => fb.x >= -120 && fb.x <= ARENA_W + 120);
  }

  // ---------- render ----------
  render(alpha: number) {
    const { W, H } = this.stage, p = this.player, b = this.boss;
    const camX = lerp(this.pcam, this.cam, alpha);
    const sh = this.trauma * this.trauma * 7;
    const shx = sh ? rnd(-sh, sh) : 0, shy = sh ? rnd(-sh, sh) : 0;
    const left = Math.round(camX - W / 2 + shx), bottom = Math.round(shy);
    const cx = left + W / 2, cy = bottom + H / 2;
    this.stage.camera.position.set(cx, cy, 5);
    this.bg.update(left, W, cy);

    const pX = lerp(p.px, p.x, alpha), pZ = lerp(p.pz, p.z, alpha);
    const bX = lerp(b.px, b.x, alpha), bZ = lerp(b.pz, b.z, alpha);

    // boss
    const bf = b.frame;
    this.bossSpr.draw(bf, bX, GROUND + bZ - (bf.h - bf.foot), b.face);
    this.bossSpr.flash = this.bossWhite > 0 ? 1 : 0;
    this.bossSpr.opacity = b.alpha;
    this.bossSpr.setTint('#ff4020', b.phase === 2 ? 0.06 + Math.sin(this.clock * 6) * 0.03 : 0);
    const hot = bf.hb ? 1 : 0;
    this.bossLight.position.set(bX + b.face * 30, GROUND + 70, 0);
    const ls = 260 + hot * 160; this.bossLight.scale.set(ls, ls * 0.8, 1);
    (this.bossLight.material as THREE.MeshBasicMaterial).opacity = (0.25 + hot * 0.55 + (b.phase === 2 ? 0.15 : 0)) * b.alpha;
    this.shadowB.position.set(bX, GROUND + 1, 0); this.shadowB.scale.set(58 * (1 - Math.min(0.6, bZ / 250)), 5, 1);
    for (const l of this.brazierLights) (l.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(this.clock * 9 + l.position.x) * 0.08;

    // ghosts
    this.ghostSpr.forEach((g, i) => {
      const gh = this.ghosts[i];
      if (!gh) { g.hide(); return; }
      g.draw(gh.f, gh.x, gh.y + (gh.f.gy ?? 0), gh.dir); g.opacity = (gh.life / 0.2) * 0.45;
    });

    // player
    const blink = p.inv > 0 && p.st !== 'dead' && ((this.clock * 24) | 0) % 2 === 0;
    const pf = p.frame;
    this.heroSpr.draw(pf, pX, GROUND + pZ + (pf.gy ?? 0), p.face);
    this.heroSpr.mesh.rotation.z = p.st === 'dead' ? -p.face * Math.min(1.3, p.deadT * 3) : 0;
    this.heroSpr.opacity = p.st === 'dead' ? Math.max(0.35, 1 - p.deadT * 0.4) : blink ? 0.4 : 1;
    this.heroSpr.setTint('#ff2a44', p.flash * 0.7);
    this.heroSpr.flash = 0;
    this.shadowP.position.set(pX, GROUND + 1, 0); this.shadowP.scale.set(16 * (1 - Math.min(0.6, pZ / 160)), 3, 1);

    // fireballs
    for (const fb of this.balls) fb.sprite.draw(fb.f, fb.x + (fb.dir > 0 ? -fb.f.w * 0.5 + fb.f.ax : fb.f.w * 0.5 - fb.f.ax), GROUND - 2, fb.dir);

    // canvas fx
    const v: View = { left, bottom, H };
    const g = this.glow.ctx; this.glow.begin();
    for (const bx of BRAZIERS) flame(g, Math.round(bx - left), Math.round(H - (GROUND + 52 - bottom)), 18, 20, this.clock, bx);
    for (const f of this.fires) flame(g, Math.round(f.x - left), Math.round(H - (GROUND - bottom)), 26, 26 * Math.min(1, (f.life - f.t) * 3), this.clock, f.x);
    for (const q of this.pillars) {
      const k = q.t - q.delay, X = Math.round(q.x - left), Y = Math.round(H - (GROUND - bottom));
      if (k < 0) continue;
      if (k < 0.75) {
        const on = ((k * 14) | 0) % 2;
        g.fillStyle = on ? 'rgba(255,170,90,.95)' : 'rgba(255,90,40,.6)'; g.fillRect(X - 15, Y - 1, 30, 2);
        g.fillStyle = 'rgba(255,90,40,.10)'; g.fillRect(X - 15, Y - 130, 30, 129);
        g.fillStyle = 'rgba(255,170,90,.5)'; g.fillRect(X - 15, Y - 1 - ((k * 220) % 128), 30, 1);
      } else if (k < 1.25) {
        const s = k < 0.82 ? (k - 0.75) / 0.07 : k > 1.1 ? (1.25 - k) / 0.15 : 1;
        flame(g, X, Y, 30, 132 * s, this.clock, q.x);
      }
    }
    if (b.st === 'chargeTell') { const X = Math.round(b.x + b.face * 26 - left), Y = Math.round(H - (GROUND + 104 - bottom)); g.fillStyle = '#fff1c4'; g.fillRect(X - 6, Y, 12, 1); g.fillRect(X, Y - 6, 1, 12); }
    this.fx.drawGlow(g, v, this.clock);
    this.glow.end(cx, cy);
    const fr = this.front.ctx; this.front.begin(); this.fx.drawFront(fr, v); this.front.end(cx, cy);

    this.stage.mComp.uniforms.flash.value = 0;
    this.stage.render(this.clock);
  }
}
