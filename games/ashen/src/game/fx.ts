import { rnd } from '../core/math';

// Particles and short-lived effects, drawn into two canvas layers:
// glow (additive: fire, sparks, slashes -> they bloom) and front (normal: dust, text).

export interface View { left: number; bottom: number; H: number }
const sx = (v: View, x: number) => Math.round(x - v.left);
const sy = (v: View, y: number) => Math.round(v.H - (y - v.bottom));

interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number; g: number; glow: boolean; drag: number }
interface Num { x: number; y: number; v: string; t: number; c: string; big: boolean }
interface Fx { kind: 'spark' | 'smear' | 'ring' | 'flash'; x: number; y: number; t: number; dur: number; dir: number; size: number; c: string }

const FIRE = ['#fff3c4', '#ffd36b', '#ff9a3c', '#ff6a2a', '#d9382a'];
export const EMBER = ['#ffd36b', '#ff9a3c', '#ff6a2a'];

export class Effects {
  parts: P[] = [];
  nums: Num[] = [];
  fx: Fx[] = [];
  ashT = 0;

  p(x: number, y: number, vx: number, vy: number, life: number, c: string, s = 1, g = 0, glow = true, drag = 0) {
    if (this.parts.length < 700) this.parts.push({ x, y, vx, vy, life, max: life, c, s, g, glow, drag });
  }
  /** 6-12 particles in a 90° cone pointing away from the hit. */
  hitBurst(x: number, y: number, dir: number, n: number, colors: string[], speed: number) {
    for (let i = 0; i < n; i++) {
      const a = (dir > 0 ? 0 : Math.PI) + rnd(-0.8, 0.8), s = rnd(speed * 0.4, speed);
      this.p(x, y, Math.cos(a) * s, Math.sin(a) * s + rnd(0, 60), rnd(0.2, 0.4), colors[(Math.random() * colors.length) | 0], Math.random() < 0.3 ? 2 : 1, -380, true, 3);
    }
  }
  burst(x: number, y: number, n: number, colors: string[], speed: number, life = 0.5, g = -200, size = 2, glow = true) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = rnd(speed * 0.3, speed); this.p(x, y, Math.cos(a) * s, Math.sin(a) * s, rnd(life * 0.5, life), colors[(Math.random() * colors.length) | 0], size, g, glow, 1.5); }
  }
  dust(x: number, y: number, n: number, dir = 0) {
    for (let i = 0; i < n; i++) this.p(x + rnd(-6, 6), y + 1, rnd(-40, 40) + dir * rnd(20, 70), rnd(8, 40), rnd(0.25, 0.5), Math.random() < 0.5 ? '#8a7a86' : '#5e5060', Math.random() < 0.3 ? 2 : 1, -60, false, 4);
  }
  embers(x: number, y: number, n: number, spread = 10) {
    for (let i = 0; i < n; i++) this.p(x + rnd(-spread, spread), y + rnd(-spread, spread), rnd(-30, 30), rnd(30, 110), rnd(0.4, 1.0), EMBER[(Math.random() * 3) | 0], 1, 40, true, 1);
  }
  spark(x: number, y: number, dir: number, size: number, c = '#fff6d8') { this.fx.push({ kind: 'spark', x, y, t: 0, dur: 0.11, dir, size, c }); }
  smear(x: number, y: number, dir: number, size: number, c = '#ffe9d0') { this.fx.push({ kind: 'smear', x, y, t: 0, dur: 0.09, dir, size, c }); }
  ring(x: number, y: number, size: number, c = '#ffb46b') { this.fx.push({ kind: 'ring', x, y, t: 0, dur: 0.35, dir: 1, size, c }); }
  num(x: number, y: number, v: number | string, c = '#fff', big = false) { this.nums.push({ x, y, v: String(v), t: 0, c, big }); }

  update(dt: number, camLeft: number, W: number) {
    for (const q of this.parts) {
      q.life -= dt; q.vy += q.g * dt;
      if (q.drag) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k + q.g * dt * (1 - k); }
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    this.parts = this.parts.filter(q => q.life > 0);
    for (const n of this.nums) n.t += dt; this.nums = this.nums.filter(n => n.t < 0.75);
    for (const f of this.fx) f.t += dt; this.fx = this.fx.filter(f => f.t < f.dur);
    // ambient: falling ash and rising embers
    this.ashT += dt;
    while (this.ashT > 0.06) {
      this.ashT -= 0.06;
      this.p(camLeft + rnd(-20, W + 20), 380, rnd(-14, 4), rnd(-22, -12), rnd(5, 9), Math.random() < 0.5 ? '#6f6470' : '#9a8f98', 1, 0, false, 0);
      if (Math.random() < 0.35) this.p(camLeft + rnd(0, W), 40 + rnd(0, 10), rnd(-8, 8), rnd(18, 40), rnd(2, 4), EMBER[(Math.random() * 3) | 0], 1, 2, true, 0);
    }
  }

  drawGlow(c: CanvasRenderingContext2D, v: View, t: number) {
    for (const q of this.parts) {
      if (!q.glow) continue;
      c.globalAlpha = Math.min(1, (q.life / q.max) * 1.6);
      c.fillStyle = q.c; c.fillRect(sx(v, q.x), sy(v, q.y), q.s, q.s);
    }
    c.globalAlpha = 1;
    for (const f of this.fx) {
      const k = f.t / f.dur, X = sx(v, f.x), Y = sy(v, f.y);
      if (f.kind === 'spark') {
        c.strokeStyle = f.c; c.lineWidth = 2; c.globalAlpha = 1 - k;
        const r0 = f.size * (0.3 + k * 0.5), r1 = f.size * (0.8 + k * 0.6);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.283 + (f.dir > 0 ? 0.2 : -0.2);
          c.beginPath(); c.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0 * 0.75); c.lineTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1 * 0.75); c.stroke();
        }
        c.fillStyle = '#fff'; c.globalAlpha = (1 - k) * 0.9; c.fillRect(X - 2, Y - 2, 4, 4);
      } else if (f.kind === 'smear') {
        c.globalAlpha = 1 - k; c.fillStyle = f.c;
        const len = f.size * (1 - k * 0.4);
        c.fillRect(f.dir > 0 ? X - len : X, Y - 1, len, 2);
        c.fillRect(f.dir > 0 ? X - len * 0.6 : X, Y - 5, len * 0.6, 1);
        c.fillRect(f.dir > 0 ? X - len * 0.5 : X, Y + 4, len * 0.5, 1);
      } else if (f.kind === 'ring') {
        c.globalAlpha = 1 - k; c.strokeStyle = f.c; c.lineWidth = 2;
        c.beginPath(); c.ellipse(X, Y, f.size * (0.3 + k), f.size * (0.3 + k) * 0.3, 0, 0, 6.283); c.stroke();
      }
    }
    c.globalAlpha = 1;
    void t;
  }

  drawFront(c: CanvasRenderingContext2D, v: View) {
    for (const q of this.parts) {
      if (q.glow) continue;
      c.globalAlpha = Math.min(1, (q.life / q.max) * 1.5);
      c.fillStyle = q.c; c.fillRect(sx(v, q.x), sy(v, q.y), q.s, q.s);
    }
    c.globalAlpha = 1;
    c.textAlign = 'center';
    for (const n of this.nums) {
      const k = n.t / 0.75, rise = n.t < 0.12 ? n.t / 0.12 : 1;
      c.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      c.font = `700 ${n.big ? 17 : 12}px "Pixelify Sans", monospace`;
      const X = sx(v, n.x), Y = sy(v, n.y + rise * 16 + n.t * 18);
      c.fillStyle = '#120812'; c.fillText(n.v, X + 1, Y + 1); c.fillText(n.v, X - 1, Y); c.fillText(n.v, X, Y - 1);
      c.fillStyle = n.c; c.fillText(n.v, X, Y);
    }
    c.globalAlpha = 1;
  }
}

/** Pixel flame column used by pillars, ground fire and braziers. */
export function flame(c: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, t: number, seed = 0) {
  if (h <= 1) return;
  for (let k = 0; k < 4; k++) {
    c.fillStyle = [FIRE[4], FIRE[3], FIRE[1], FIRE[0]][k];
    const ww = w * (1 - k * 0.22), hh = h * (1 - k * 0.2);
    for (let i = -ww / 2; i < ww / 2; i += 2) {
      const f = hh * (0.55 + 0.45 * Math.abs(Math.sin(t * 13 + i * 0.63 + k * 1.7 + seed))) * (1 - (Math.abs(i) / (ww / 2 + 2)) * 0.55);
      c.fillRect(Math.round(X + i), Math.round(Y - f), 2, Math.round(f));
    }
  }
}
