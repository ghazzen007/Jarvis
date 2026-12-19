import * as THREE from 'three';
import { ARENA_W, GROUND } from '../config';

// Procedural, parallax-layered arena: a burning throne-city at night.
// Each layer is painted once into a canvas; only its position changes per frame.

type Ctx = CanvasRenderingContext2D;
let seed = 1;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

interface Layer { mesh: THREE.Mesh; p: number; w: number }

function canvasTex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
  return t;
}
function plane(c: HTMLCanvasElement, order: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(c.width, c.height),
    new THREE.MeshBasicMaterial({ map: canvasTex(c), transparent: true, depthTest: false, depthWrite: false }));
  m.renderOrder = order; m.frustumCulled = false; return m;
}
const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; return { c, x }; };
// y helpers: canvases are y-down, world is y-up; groundY is the floor line in canvas space
const circ = (x: Ctx, cx: number, cy: number, r: number) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };

function sky(W: number, H: number) {
  const { c, x } = mk(W, H), gy = H - GROUND;
  const g = x.createLinearGradient(0, 0, 0, gy);
  g.addColorStop(0, '#07071a'); g.addColorStop(0.45, '#161131'); g.addColorStop(0.78, '#3b1a2e'); g.addColorStop(1, '#7a2f22');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  seed = 3;
  for (let i = 0; i < W * 0.3; i++) { x.fillStyle = R() < 0.2 ? '#d9d4ff' : '#6b6597'; x.fillRect((R() * W) | 0, (R() * gy * 0.55) | 0, 1, 1); }
  // moon behind drifting smoke
  const mx = Math.round(W * 0.74), my = 74;
  const gl = x.createRadialGradient(mx, my, 8, mx, my, 120); gl.addColorStop(0, 'rgba(255,214,190,.30)'); gl.addColorStop(1, 'rgba(255,214,190,0)');
  x.fillStyle = gl; x.fillRect(mx - 120, my - 120, 240, 240);
  x.fillStyle = '#f2dccb'; circ(x, mx, my, 30);
  x.fillStyle = '#d8bfae'; circ(x, mx - 9, my - 7, 7); circ(x, mx + 11, my + 6, 5); circ(x, mx + 2, my + 16, 3);
  for (let i = 0; i < 7; i++) {
    x.fillStyle = `rgba(20,12,28,${0.35 + R() * 0.3})`;
    const sx = R() * W, sy = 40 + R() * 120, sw = 160 + R() * 220;
    x.beginPath(); x.ellipse(sx, sy, sw / 2, 9 + R() * 8, 0, 0, 7); x.fill();
  }
  // horizon fire glow
  const hg = x.createLinearGradient(0, gy - 90, 0, gy);
  hg.addColorStop(0, 'rgba(255,120,40,0)'); hg.addColorStop(1, 'rgba(255,120,50,.35)');
  x.fillStyle = hg; x.fillRect(0, gy - 90, W, 90);
  return c;
}

function far(w: number, H: number) {
  const { c, x } = mk(w, H), gy = H - GROUND - 16;
  seed = 11;
  let px = -10;
  while (px < w + 20) {
    const tw = 12 + R() * 30, th = 40 + R() * 95;
    x.fillStyle = '#21152b'; x.fillRect(px, gy - th, tw, th + 20);
    if (R() < 0.5) { x.beginPath(); x.moveTo(px - 2, gy - th); x.lineTo(px + tw / 2, gy - th - 12 - R() * 26); x.lineTo(px + tw + 2, gy - th); x.fill(); }
    if (R() < 0.45) { x.fillStyle = R() < 0.5 ? '#ff9a4a' : '#c7542a'; x.fillRect(px + tw / 2 - 1, gy - th + 12 + R() * 30, 2, 3); }
    px += tw + R() * 14;
  }
  return c;
}

function mid(w: number, H: number) {
  const { c, x } = mk(w, H), gy = H - GROUND;
  seed = 23;
  // colosseum arcade
  for (let ax = -30; ax < w + 60; ax += 96) {
    const ah = 118 + R() * 16;
    x.fillStyle = '#170f1f';
    x.fillRect(ax, gy - ah, 14, ah); x.fillRect(ax + 82, gy - ah, 14, ah);
    x.beginPath(); x.moveTo(ax, gy - ah); x.quadraticCurveTo(ax + 48, gy - ah - 46, ax + 96, gy - ah); x.lineTo(ax + 96, gy - ah + 8); x.quadraticCurveTo(ax + 48, gy - ah - 30, ax, gy - ah + 8); x.fill();
    x.fillRect(ax - 4, gy - ah - 34, 104, 6);
    if (R() < 0.55) { // tattered crimson banner
      const bx = ax + 30 + R() * 20, bh = 40 + R() * 30;
      x.fillStyle = '#5b1026'; x.fillRect(bx, gy - ah - 26, 18, bh);
      x.fillStyle = '#7d1932'; x.fillRect(bx + 2, gy - ah - 26, 3, bh);
      x.fillStyle = '#170f1f'; for (let k = 0; k < 4; k++) x.fillRect(bx + k * 5, gy - ah - 26 + bh - (k % 2) * 6, 3, 8);
      x.fillStyle = '#c99a3c'; x.fillRect(bx + 6, gy - ah - 12, 6, 6); // lion crest
    }
  }
  return c;
}

function ground(w: number, H: number) {
  const { c, x } = mk(w, H), gy = H - GROUND;
  seed = 41;
  const g = x.createLinearGradient(0, gy, 0, H); g.addColorStop(0, '#3a2530'); g.addColorStop(0.25, '#21151e'); g.addColorStop(1, '#0d0910');
  x.fillStyle = g; x.fillRect(0, gy, w, H - gy);
  x.fillStyle = '#6b4342'; x.fillRect(0, gy, w, 1);
  x.fillStyle = '#4a2f35'; x.fillRect(0, gy + 1, w, 1);
  x.fillStyle = '#1a1018';
  for (let row = 0; row < 5; row++) {
    const yy = gy + 6 + row * (6 + row * 2), step = 30 + row * 6;
    x.fillRect(0, yy, w, 1);
    for (let tx = (row % 2) * step * 0.5; tx < w; tx += step) x.fillRect(tx | 0, yy - 5 - row, 1, 5 + row);
  }
  // ember cracks (bright enough to bloom)
  for (let i = 0; i < w / 45; i++) {
    let cx = R() * w, cy = gy + 4 + R() * (GROUND - 10);
    x.fillStyle = R() < 0.5 ? '#ff7a2e' : '#d9462a';
    for (let k = 0; k < 8; k++) { x.fillRect(cx | 0, cy | 0, 2, 1); cx += R() * 4 - 1; cy += R() * 2 - 0.9; }
  }
  // brazier stands at fixed world positions (flames are animated in the fx layer)
  for (const bx of BRAZIERS) {
    x.fillStyle = '#120b12'; x.fillRect(bx - 3, gy - 46, 6, 46); x.fillRect(bx - 12, gy - 52, 24, 8); x.fillRect(bx - 8, gy - 2, 16, 3);
    x.fillStyle = '#6b4a2a'; x.fillRect(bx - 12, gy - 52, 24, 1);
  }
  return c;
}

function fore(w: number, H: number) {
  const { c, x } = mk(w, H);
  seed = 57;
  x.fillStyle = '#05030a';
  for (let px = 0; px < w; px += 140 + R() * 160) {
    const rw = 30 + R() * 60, rh = 10 + R() * 18;
    x.beginPath(); x.moveTo(px, H); x.lineTo(px + rw * 0.2, H - rh); x.lineTo(px + rw * 0.55, H - rh - 6); x.lineTo(px + rw, H); x.fill();
  }
  return c;
}

export const BRAZIERS = [70, ARENA_W * 0.5, ARENA_W - 70];

export class Background {
  private layers: Layer[] = [];
  private skyMesh: THREE.Mesh | null = null;
  constructor(private scene: THREE.Scene) {}

  build(W: number, H: number) {
    for (const l of this.layers) { this.scene.remove(l.mesh); disposeMesh(l.mesh); }
    if (this.skyMesh) { this.scene.remove(this.skyMesh); disposeMesh(this.skyMesh); }
    this.skyMesh = plane(sky(W, H), 0); this.scene.add(this.skyMesh);
    const defs: [number, (w: number, h: number) => HTMLCanvasElement, number][] = [[0.18, far, 1], [0.5, mid, 2], [1, ground, 3], [1.28, fore, 40]];
    this.layers = defs.map(([p, fn, order]) => {
      const w = Math.ceil(W + Math.max(0, ARENA_W - W) * p + Math.max(0, p - 1) * W + 8);
      const mesh = plane(fn(w, H), order); this.scene.add(mesh);
      return { mesh, p, w };
    });
  }

  /** camLeft = world x at the left edge of the view; cy = camera centre y. */
  update(camLeft: number, W: number, cy: number) {
    if (this.skyMesh) this.skyMesh.position.set(camLeft + W / 2, cy, 0);
    for (const l of this.layers) {
      const left = Math.round(camLeft * (1 - l.p));
      l.mesh.position.set(left + l.w / 2, cy, 0);
    }
  }
}
function disposeMesh(m: THREE.Mesh) { (m.material as THREE.MeshBasicMaterial).map?.dispose(); (m.material as THREE.Material).dispose(); m.geometry.dispose(); }
