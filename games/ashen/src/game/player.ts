import { ARENA_W, GROUND, PLAYER as P } from '../config';
import { approach, clamp, type Box } from '../core/math';
import type { Input } from '../core/input';
import { COMBO, HERO, HERO_FRAMES, type Clip, type HitDef } from './data';
import type { Frame } from '../render/sprite';
import { sfx } from '../core/audio';

// Input -> Controller (this state machine) -> Motor (integrate). The world listens to events
// (hit, landed, dashed...) to spawn effects, so feel tweaks never touch control code.

export type PState = 'idle' | 'run' | 'skid' | 'squat' | 'air' | 'land' | 'attack' | 'airAttack' | 'dash' | 'hurt' | 'dead';

export interface PlayerEvents {
  attackHit(p: Player, hit: HitDef, box: Box): void;
  dust(x: number, y: number, n: number, dir: number): void;
  ghost(p: Player): void;
}

const G = (2 * P.jumpHeight) / (P.jumpApexTime * P.jumpApexTime);
const V_JUMP = G * P.jumpApexTime;

export class Player {
  x = 160; z = 0; vx = 0; vz = 0; face = 1;
  px = 160; pz = 0;                // previous step (render interpolation)
  hp = P.hp;
  st: PState = 'idle'; t = 0;
  clip: Clip = HERO.idle; clipName = 'idle'; fi = 0; ft = 0;
  hitDone = new Set<number>();
  combo = 0;
  airAttackUsed = false; airDashUsed = false; jumpCut = false;
  inv = 0; flash = 0; dashCd = 0; specialCd = 0;
  ghostT = 0; dustT = 0; dashDir = 1;
  deadT = 0;

  get frame(): Frame { const [row, i] = this.clip.frames[this.fi]; return HERO_FRAMES[row][i]; }
  get grounded() { return this.z <= 0 && this.vz <= 0; }
  get invulnerable() { return this.inv > 0 || (this.st === 'dash' && this.fi === 1); }

  play(name: string) { this.clip = HERO[name]; this.clipName = name; this.fi = 0; this.ft = 0; this.hitDone.clear(); }
  setState(s: PState, clip?: string) { this.st = s; this.t = 0; if (clip) this.play(clip); }

  /** Advance the clip; returns true when a non-looping clip finished. Fires frame events. */
  private advance(dt: number, ev: PlayerEvents) {
    this.ft += dt * 1000;
    let done = false;
    while (this.ft >= this.clip.ms[this.fi]) {
      this.ft -= this.clip.ms[this.fi];
      if (this.fi + 1 >= this.clip.frames.length) { if (this.clip.loop) this.fi = 0; else { done = true; this.ft = 0; break; } }
      else { this.fi++; this.enterFrame(ev); }
    }
    return done;
  }
  private enterFrame(ev: PlayerEvents) {
    const c = this.clip;
    if (c.whoosh === this.fi) sfx.whoosh();
    const hit = c.hits?.[this.fi];
    if (hit && !this.hitDone.has(this.fi)) {
      this.hitDone.add(this.fi);
      // priority: hand-placed box > slash trail drawn in the frame > the body's reach
      const f = this.frame, g = GROUND + this.z;
      const r = hit.box ?? f.hb;
      let box: Box;
      if (r) box = this.face > 0 ? { x0: this.x + r[0], x1: this.x + r[1], y0: g + r[2], y1: g + r[3] } : { x0: this.x - r[1], x1: this.x - r[0], y0: g + r[2], y1: g + r[3] };
      else {
        const front = Math.max(30, f.w - f.ax + 3), y0 = g + (f.gy ?? 0) + f.h * (hit.tag === 'kick' ? 0.25 : 0.4), y1 = g + (f.gy ?? 0) + f.h;
        box = this.face > 0 ? { x0: this.x - 4, x1: this.x + front, y0, y1 } : { x0: this.x - front, x1: this.x + 4, y0, y1 };
      }
      ev.attackHit(this, hit, box);
    }
  }

  private faceToward(bossX: number, dir: number) { this.face = dir !== 0 ? dir : (bossX >= this.x ? 1 : -1); }

  private startAttack(name: string, bossX: number, dir: number, ev: PlayerEvents) {
    this.faceToward(bossX, dir); this.setState('attack', name); this.enterFrame(ev);
  }
  /** SKILL: standing = Ember Blade, holding a direction = Rising Fang (dash-in). */
  private startSpecial(bossX: number, d: number, ev: PlayerEvents) {
    this.specialCd = P.specialCooldown; this.startAttack(d !== 0 ? 'risingFang' : 'emberBlade', bossX, d, ev);
  }
  private startJump() { this.setState('squat', 'squat'); }
  private startDash(dir: number, ev: PlayerEvents) {
    this.dashDir = dir !== 0 ? dir : -this.face;
    this.setState('dash', this.dashDir === this.face ? 'dash' : 'backDash'); this.dashCd = P.dashCooldown; sfx.dash();
    if (this.z <= 0) ev.dust(this.x, GROUND, 6, -this.dashDir);
  }

  update(dt: number, inp: Input, bossX: number, ev: PlayerEvents) {
    this.px = this.x; this.pz = this.z;
    this.t += dt; this.inv = Math.max(0, this.inv - dt); this.flash = Math.max(0, this.flash - dt * 7);
    this.dashCd -= dt; this.specialCd -= dt;
    if (this.st === 'dead') { this.deadT += dt; this.vx = approach(this.vx, 0, 600 * dt); this.motor(dt); return; }
    const d = inp.dir, B = P.buffer;
    const free = this.st === 'idle' || this.st === 'run' || this.st === 'skid' || this.st === 'land';

    if (free) {
      if (inp.consume('jump', B)) { this.startJump(); }
      else if (this.dashCd <= 0 && inp.consume('dash', B)) { this.startDash(d, ev); }
      else if (this.specialCd <= 0 && inp.consume('special', B)) { this.startSpecial(bossX, d, ev); }
      else if (inp.consume('attack', B)) {
        this.combo = 0;
        const sprint = this.st === 'run' && Math.abs(this.vx) > P.runSpeed * 0.7;
        this.startAttack(sprint ? 'barrage' : COMBO[0], bossX, d, ev);
      }
    }

    switch (this.st) {
      case 'idle': case 'run': case 'skid': case 'land': {
        if (d !== 0) {
          if (this.st !== 'run' || d !== this.face) {
            if (this.st === 'run' && d !== this.face) ev.dust(this.x, GROUND, 4, d);
            this.face = d; this.setState('run', 'runStart');
          }
          this.vx = approach(this.vx, d * P.runSpeed, P.runAccel * dt);
          if (this.clipName === 'runStart' && this.advance(dt, ev)) this.play('run');
          this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; ev.ghost(this); }
          this.dustT -= dt; if (this.dustT <= 0) { this.dustT = 0.13; ev.dust(this.x - this.face * 8, GROUND, 2, -this.face); sfx.step(); }
        } else {
          if (this.st === 'run') { this.setState('skid', 'skid'); ev.dust(this.x + this.face * 6, GROUND, 5, this.face); }
          this.vx = approach(this.vx, 0, P.runDecel * dt);
          if (this.st === 'skid' || this.st === 'land') { if (this.advance(dt, ev)) this.setState('idle', 'idle'); }
          else this.advance(dt, ev);
        }
        break;
      }
      case 'squat':
        this.vx = approach(this.vx, d * P.runSpeed, P.runAccel * dt);
        if (this.t >= P.jumpSquat) {
          this.vz = V_JUMP; this.z = 0.01; this.jumpCut = false; this.airAttackUsed = false; this.airDashUsed = false;
          this.setState('air', 'rise1'); sfx.jump(); ev.dust(this.x, GROUND, 7, 0);
        }
        break;
      case 'air': {
        if (d !== 0) this.face = d;
        this.vx = approach(this.vx, d * P.runSpeed, P.airAccel * dt);
        if (!this.airAttackUsed && inp.consume('attack', B)) { this.airAttackUsed = true; this.setState('airAttack', 'airKick'); this.enterFrame(ev); break; }
        if (!this.airDashUsed && this.dashCd <= 0 && inp.consume('dash', B)) { this.airDashUsed = true; this.startDash(d || this.face, ev); this.vz = 0; break; }
        const want = this.t < 0.07 ? 'rise1' : this.vz > 110 ? 'rise2' : 'fall';
        if (this.clipName !== want) this.play(want);
        break;
      }
      case 'airAttack':
        this.vx = approach(this.vx, d * P.runSpeed * 0.6, P.airAccel * dt);
        if (this.advance(dt, ev)) this.setState('air', 'fall');
        break;
      case 'attack': {
        const c = this.clip, mv = c.move?.[this.fi];
        this.vx = mv !== undefined ? this.face * mv : approach(this.vx, 0, 1400 * dt);
        const done = this.advance(dt, ev);
        const canCancel = c.cancelFrom !== undefined && this.fi >= c.cancelFrom;
        const isCombo = (COMBO as readonly string[]).includes(this.clipName);
        if (canCancel || done) {
          if (inp.consume('jump', B)) { this.startJump(); break; }
          if (this.dashCd <= 0 && inp.consume('dash', B)) { this.startDash(d, ev); break; }
          if (this.specialCd <= 0 && inp.consume('special', B)) { this.startSpecial(bossX, d, ev); break; }
          if (isCombo && this.combo < COMBO.length - 1 && inp.consume('attack', B)) { this.combo++; this.startAttack(COMBO[this.combo], bossX, d, ev); break; }
        }
        if (done) this.setState('idle', 'idle');
        break;
      }
      case 'dash': {
        const air = this.z > 0;
        if (this.fi === 1) { this.vx = this.dashDir * P.dashSpeed * (1 - Math.min(1, this.ft / 165) * 0.45); this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.03; ev.ghost(this); } }
        else this.vx = approach(this.vx, 0, 2400 * dt);
        if (air) this.vz = Math.max(this.vz, -40);
        if (this.advance(dt, ev)) this.setState(air ? 'air' : 'idle', air ? 'fall' : 'idle');
        break;
      }
      case 'hurt':
        this.vx = approach(this.vx, 0, 700 * dt);
        if (this.advance(dt, ev)) this.setState(this.z > 0 ? 'air' : 'idle', this.z > 0 ? 'fall' : 'idle');
        break;
    }
    this.motor(dt, inp, ev);
  }

  /** Integrate position with variable-height jump, floaty apex and heavier fall. */
  private motor(dt: number, inp?: Input, ev?: PlayerEvents) {
    this.x = clamp(this.x + this.vx * dt, 18, ARENA_W - 18);
    if (this.z > 0 || this.vz > 0) {
      if (inp && !inp.jumpHeld && this.vz > 0 && !this.jumpCut && (this.st === 'air')) { this.vz *= P.jumpCutMul; this.jumpCut = true; }
      let g = G;
      if (this.vz < 0) g *= P.fallGravityMul;
      else if (inp?.jumpHeld && this.vz < 70) g *= P.apexGravityMul;
      if (this.st === 'airAttack' && this.fi === 1 && this.ft < 120) g *= 0.35;   // brief hang on the kick
      if (this.st === 'dash') g = 0;
      this.vz -= g * dt; this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0; this.vz = 0;
        if (this.st === 'air' || this.st === 'airAttack') { this.setState('land', 'land'); this.vx *= 0.4; sfx.land(); ev?.dust(this.x, GROUND, 8, 0); }
      }
    }
  }

  hurt(dmg: number, fromX: number) {
    this.hp = Math.max(0, this.hp - dmg); this.flash = 1;
    this.inv = P.hurtInvuln;
    this.vx = (this.x >= fromX ? 1 : -1) * 210;
    if (this.hp <= 0) { this.setState('dead', 'dead'); this.deadT = 0; return; }
    if (this.z > 0) this.vz = Math.max(this.vz, 140);
    this.setState('hurt', 'hurt');
  }

  hurtBox(): Box {
    const lift = this.st === 'attack' ? Math.max(0, this.frame.gy ?? 0) : 0;   // leaps inside an attack really leave the ground
    const y0 = GROUND + this.z + lift;
    return { x0: this.x - P.bodyHalf, x1: this.x + P.bodyHalf, y0, y1: y0 + (this.st === 'squat' || this.st === 'land' || this.st === 'dash' ? 70 : P.bodyHeight) };
  }
}
