import { ARENA_W, BOSS as BC, GROUND } from '../config';
import { approach, clamp, rnd, type Box } from '../core/math';
import { sfx } from '../core/audio';
import { BOSS, BOSS_FRAMES, type BossClip, type BossFrame } from './data';

// Scarface's brain: read distance -> pick a telegraphed attack -> commit -> recover.
// Every hit he lands comes from a frame where the art shows it (fire box = hitbox),
// and every attack has a readable wind-up so the player can always react.

export type BState = 'intro' | 'idle' | 'stalk' | 'slash' | 'heavy' | 'breath' | 'aoe' | 'chargeTell' | 'charge' | 'chargeEnd'
  | 'leapSquat' | 'leap' | 'leapLand' | 'special' | 'roar' | 'stagger' | 'dead';

export interface BossWorld {
  px: number; pz: number;
  hitPlayer(dmg: number, box: Box, fromX: number): boolean;
  groundFire(x: number, dir: number, speed: number, life: number): void;
  pillar(x: number, delay: number): void;
  fireball(x: number, dir: number, frame: BossFrame): void;
  shake(v: number): void;
  embers(x: number, y: number, n: number, spread: number): void;
  dust(x: number, y: number, n: number, dir: number): void;
  ring(x: number, y: number, size: number): void;
  banner(title: string, sub: string): void;
}

export class Boss {
  x = ARENA_W - 260; z = 0; vx = 0; vz = 0; face = -1;
  px = this.x; pz = 0;
  hp = BC.hp; phase = 1; pendingPhase = false;
  st: BState = 'intro'; t = 0;
  clip: BossClip = BOSS.idle; clipName = 'idle'; fi = 0; ft = 0;
  flash = 0; poise = 0; cd = 1.2; last = ''; nearT = 0; alpha = 1; deadT = 0;
  private hitFrames = new Set<number>();
  private tickT = 0;
  private leapG = 0;

  get frame(): BossFrame { return BOSS_FRAMES[this.clip.row][this.clip.frames[this.fi]]; }
  get frameIndex() { return this.clip.frames[this.fi]; }
  private get speed() { return this.phase === 2 ? 1.18 : 1; }

  play(name: string) { this.clip = BOSS[name]; this.clipName = name; this.fi = 0; this.ft = 0; this.hitFrames.clear(); }
  private go(s: BState, clip?: string) { this.st = s; this.t = 0; if (clip) this.play(clip); }

  /** returns { done, entered } -- entered is true on the step a new frame starts */
  private advance(dt: number) {
    this.ft += dt * 1000 * (this.st === 'idle' || this.st === 'stalk' ? 1 : this.speed);
    let done = false, entered = false;
    while (this.ft >= this.clip.ms[this.fi]) {
      this.ft -= this.clip.ms[this.fi];
      if (this.fi + 1 >= this.clip.frames.length) { if (this.clip.loop) { this.fi = 0; entered = true; } else { done = true; this.ft = 0; break; } }
      else { this.fi++; entered = true; }
    }
    return { done, entered };
  }

  /** World-space box of the fire drawn in the current frame (null if none). */
  fireBox(): Box | null {
    const f = this.frame; if (!f.hb) return null;
    const [a, b, c, d] = f.hb;
    const y0 = GROUND + this.z + c, y1 = GROUND + this.z + d;
    return this.face > 0 ? { x0: this.x + a, x1: this.x + b, y0, y1 } : { x0: this.x - b, x1: this.x - a, y0, y1 };
  }
  hurtBox(): Box { return { x0: this.x - BC.bodyHalf, x1: this.x + BC.bodyHalf, y0: GROUND + this.z, y1: GROUND + this.z + 135 }; }

  private toIdle(cd?: number) { this.go('idle', 'idle'); this.cd = cd ?? (this.phase === 2 ? rnd(0.35, 0.7) : rnd(0.6, 1.05)); }
  private faceP(w: BossWorld) { this.face = w.px >= this.x ? 1 : -1; }
  private once(i: number) { if (this.hitFrames.has(i)) return false; this.hitFrames.add(i); return true; }
  private strike(w: BossWorld, dmg: number, key: number) {
    const b = this.fireBox(); if (!b) return;
    if (!this.hitFrames.has(key) && w.hitPlayer(dmg, b, this.x)) this.hitFrames.add(key);
  }

  private choose(w: BossWorld): BState {
    if (this.pendingPhase) { this.pendingPhase = false; this.phase = 2; return 'roar'; }
    const d = Math.abs(w.px - this.x);
    const pool: [BState, number][] = [];
    if (d < 160) { pool.push(['slash', 4], ['heavy', 3]); if (this.nearT > 1.1) pool.push(['aoe', 6]); else pool.push(['aoe', 1]); pool.push(['leapSquat', 1]); }
    else if (d < 330) { pool.push(['breath', 4], ['chargeTell', 2], ['leapSquat', 2], ['heavy', 1]); if (this.phase === 2) pool.push(['special', 4]); }
    else { pool.push(['chargeTell', 3], ['leapSquat', 3], ['stalk', 3]); if (this.phase === 2) pool.push(['special', 2]); }
    const opts = pool.filter(o => o[0] !== this.last), tot = opts.reduce((s, o) => s + o[1], 0);
    let r = Math.random() * tot; for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; }
    return opts[0][0];
  }

  update(dt: number, w: BossWorld) {
    this.px = this.x; this.pz = this.z;
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    this.poise = Math.max(0, this.poise - dt * 7);
    this.nearT = Math.abs(w.px - this.x) < 150 ? this.nearT + dt : Math.max(0, this.nearT - dt * 2);
    const a = this.advance(dt);

    switch (this.st) {
      case 'intro':
        if (this.t > 0.6 && this.clipName !== 'roar') { this.play('roar'); w.banner('SCARFACE', 'King of Embers'); }
        if (this.clipName === 'roar' && a.entered && this.fi === 1) { w.shake(0.5); sfx.boom(); w.ring(this.x, GROUND + 4, 120); }
        if (this.clipName === 'roar' && a.done) this.toIdle(0.5);
        break;
      case 'idle':
        this.faceP(w); this.vx = approach(this.vx, 0, 900 * dt);
        this.cd -= dt;
        if (this.cd <= 0) { const s = this.choose(w); this.last = s; this.begin(s, w); }
        break;
      case 'stalk': {
        this.faceP(w); this.vx = this.face * 125 * this.speed;
        if (a.entered && this.fi % 2 === 0) { w.dust(this.x - this.face * 20, GROUND, 3, -this.face); sfx.step(); }
        if (Math.abs(w.px - this.x) < 170 || this.t > 1.8) this.toIdle(0.05);
        break;
      }
      case 'slash':
        this.vx = this.fi === 1 ? this.face * 170 : this.fi === 2 ? this.face * 60 : approach(this.vx, 0, 1400 * dt);
        if (a.entered && this.fi === 2) sfx.whooshHeavy();
        if (this.fi === 3) { if (this.once(103)) { sfx.fire(); w.shake(0.2); } this.strike(w, 14, 3); }
        if (a.done) this.toIdle();
        break;
      case 'heavy':
        this.vx = this.fi === 3 ? this.face * 120 : approach(this.vx, 0, 1400 * dt);
        if (a.entered && this.fi === 3) { sfx.whooshHeavy(); }
        if (this.fi === 3) this.strike(w, 18, 3);
        if (this.fi === 4) {
          if (this.once(104)) {
            sfx.boom(); w.shake(0.45); w.dust(this.x + this.face * 50, GROUND, 14, this.face);
            w.groundFire(this.x + this.face * 60, this.face, 230, 1.6);
            if (this.phase === 2) w.groundFire(this.x - this.face * 40, -this.face, 230, 1.6);
          }
          this.strike(w, 12, 4);
        }
        if (a.done) this.toIdle();
        break;
      case 'breath':
        this.vx = approach(this.vx, 0, 1400 * dt);
        if (a.entered && this.fi === 1) sfx.warn();
        if (a.entered && this.fi === 2) sfx.fire();
        if (this.fi >= 2) {
          this.tickT -= dt;
          const b = this.fireBox();
          if (b && this.tickT <= 0 && w.hitPlayer(5, b, this.x)) this.tickT = 0.2;
          if (Math.random() < 0.7) w.embers(this.x + this.face * rnd(40, 200), GROUND + 80, 1, 12);
        } else this.tickT = 0;
        if (a.done) this.toIdle();
        break;
      case 'aoe':
        this.vx = 0;
        if (a.entered && this.fi === 1) { sfx.warn(); w.ring(this.x, GROUND + 2, 150); }
        if (a.entered && this.fi === 3) {
          sfx.boom(); w.shake(0.6); w.embers(this.x, GROUND + 60, 30, 70);
          if (this.phase === 2) { w.pillar(w.px, 0.1); w.pillar(w.px - 90, 0.35); w.pillar(w.px + 90, 0.35); }
        }
        if (this.fi === 3) this.strike(w, 20, 3);
        if (a.done) { this.nearT = 0; this.toIdle(); }
        break;
      case 'chargeTell':
        this.vx = 0;
        if (this.t < 0.02) { sfx.warn(); }
        if (Math.random() < 0.5) w.embers(this.x + this.face * 30, GROUND + 95, 1, 4);
        if (a.done) { this.go('charge', 'charge'); sfx.dash(); }
        break;
      case 'charge': {
        this.vx = this.face * 470 * this.speed;
        if (a.entered) w.dust(this.x - this.face * 30, GROUND, 3, -this.face);
        const front = this.face > 0 ? { x0: this.x - 10, x1: this.x + 60, y0: GROUND, y1: GROUND + 62 } : { x0: this.x - 60, x1: this.x + 10, y0: GROUND, y1: GROUND + 62 };
        if (!this.hitFrames.has(900) && w.hitPlayer(16, front, this.x - this.face * 40)) this.hitFrames.add(900);
        const passed = this.face > 0 ? this.x > w.px + 110 : this.x < w.px - 110;
        const wall = this.x < 90 || this.x > ARENA_W - 90;
        if (passed || wall || this.t > 1.6) { this.go('chargeEnd', 'chargeEnd'); w.dust(this.x + this.face * 30, GROUND, 12, this.face); sfx.land(); }
        break;
      }
      case 'chargeEnd':
        this.vx = approach(this.vx, 0, 2600 * dt);
        if (a.done) this.toIdle();
        break;
      case 'leapSquat':
        this.vx = 0;
        if (a.done) {
          const tx = clamp(w.px, 120, ARENA_W - 120), T = 0.78 / this.speed, h = 140;
          this.leapG = (8 * h) / (T * T); this.vz = (this.leapG * T) / 2; this.vx = (tx - this.x) / T; this.z = 0.01;
          this.face = tx >= this.x ? 1 : -1;
          this.go('leap', 'leapRise'); sfx.jump(); w.dust(this.x, GROUND, 14, 0);
        }
        break;
      case 'leap':
        this.vz -= this.leapG * dt; this.z += this.vz * dt;
        if (this.vz < 0 && this.clipName !== 'leapAir') this.play('leapAir');
        if (this.z <= 0) {
          this.z = 0; this.vz = 0; this.vx = 0; this.go('leapLand', 'leapLand');
          sfx.boom(); w.shake(0.55); w.dust(this.x, GROUND, 18, 0); w.ring(this.x, GROUND + 2, 110);
          w.hitPlayer(16, { x0: this.x - 70, x1: this.x + 70, y0: GROUND, y1: GROUND + 60 }, this.x);
          w.groundFire(this.x + 40, 1, 270, 0.9); w.groundFire(this.x - 40, -1, 270, 0.9);
        }
        break;
      case 'leapLand':
        if (a.done) this.toIdle();
        break;
      case 'special':
        this.vx = this.fi === 1 || this.fi === 2 ? this.face * 110 : approach(this.vx, 0, 1400 * dt);
        if (a.entered && (this.fi === 1 || this.fi === 2)) sfx.whooshHeavy();
        if (this.fi >= 1 && this.fi <= 3) this.strike(w, 13, this.fi);
        if (this.fi === 4) {
          if (this.once(204)) { sfx.boom(); w.shake(0.5); }
          this.strike(w, 16, 4);
        }
        if (a.entered && this.fi === 5) w.fireball(this.x + this.face * 60, this.face, BOSS_FRAMES.special[5]);
        if (a.done) this.toIdle(this.phase === 2 ? 0.6 : 0.9);
        break;
      case 'roar':
        this.vx = 0;
        if (a.entered && this.fi === 1) {
          w.banner('THE KING BURNS', 'phase two'); sfx.boom(); w.shake(0.7); w.ring(this.x, GROUND + 4, 200);
          w.embers(this.x, GROUND + 70, 40, 60);
          w.hitPlayer(6, { x0: this.x - 130, x1: this.x + 130, y0: GROUND, y1: GROUND + 140 }, this.x);
        }
        if (a.done) this.toIdle(0.4);
        break;
      case 'stagger':
        this.vx = approach(this.vx, 0, 900 * dt);
        if (a.done) this.toIdle(0.25);
        break;
      case 'dead':
        this.vx = approach(this.vx, 0, 900 * dt); this.deadT += dt;
        if (this.deadT > 1.2) this.alpha = Math.max(0, 1 - (this.deadT - 1.2) / 1.6);
        if (Math.random() < 0.8) w.embers(this.x + rnd(-50, 50), GROUND + rnd(0, 40), 1, 6);
        break;
    }
    this.x = clamp(this.x + this.vx * dt, 60, ARENA_W - 60);
  }

  private begin(s: BState, w: BossWorld) {
    this.faceP(w);
    const clip: Partial<Record<BState, string>> = { stalk: 'stalk', slash: 'slash', heavy: 'heavy', breath: 'breath', aoe: 'aoe', chargeTell: 'chargeTell', leapSquat: 'leapSquat', special: 'special', roar: 'roar' };
    this.go(s, clip[s]);
  }

  /** Called by the world when the player lands a hit. */
  takeHit(dmg: number, poise: number, dir: number) {
    if (this.st === 'dead') return;
    this.hp = Math.max(0, this.hp - dmg); this.flash = 0.07;
    if (this.hp <= 0) { this.go('dead', 'death'); this.vx = dir * 120; this.z = 0; this.vz = 0; sfx.boom(); return; }
    if (this.hp <= BC.hp / 2 && this.phase === 1) this.pendingPhase = true;
    const armored = this.st === 'leap' || this.st === 'charge' || this.st === 'roar' || this.st === 'intro' || this.st === 'stagger';
    this.poise += poise;
    if (!armored && this.poise >= BC.poise) {
      this.poise = 0; this.go('stagger', 'stagger'); this.vx = dir * 140; sfx.stagger();
    } else if (!armored && (this.st === 'idle' || this.st === 'stalk')) this.vx = dir * 40;
  }
}
