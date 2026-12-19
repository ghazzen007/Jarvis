import { PLAYER as PC, BOSS as BC } from '../config';
import type { Hud } from '../game/world';
import type { World } from '../game/world';
import { HERO_FRAMES } from '../game/data';

const $ = (id: string) => document.getElementById(id)!;

/** DOM HUD: health bars with a delayed "chip" bar, combo counter, banners, end card. */
export class DomHud implements Hud {
  private pFill = $('p-fill'); private pChip = $('p-chip');
  private bFill = $('b-fill'); private bChip = $('b-chip');
  private comboEl = $('combo'); private comboN = $('combo-n');
  private bannerEl = $('banner');
  private skill = $('btn-special');
  private pChipV = 1; private bChipV = 1; private pLast = 1; private bLast = 1; private pHold = 0; private bHold = 0;
  private bannerT = 0;
  onRestart: () => void = () => {};

  constructor(heroImg: HTMLImageElement) {
    // portrait cropped from the idle frame's head so it is always the real sprite
    const f = HERO_FRAMES.idle2[0], c = $('portrait') as HTMLCanvasElement, x = c.getContext('2d')!;
    c.width = 34; c.height = 34; x.imageSmoothingEnabled = false;
    x.drawImage(heroImg, f.x + f.ax - 17, f.y + 2, 34, 34, 0, 0, 34, 34);
    $('btn-again').addEventListener('click', () => this.onRestart());
  }

  banner(title: string, sub: string) {
    this.bannerEl.innerHTML = `<b>${title}</b>${sub ? `<i>${sub}</i>` : ''}`;
    this.bannerEl.classList.remove('show'); void this.bannerEl.offsetWidth; this.bannerEl.classList.add('show');
    this.bannerT = 2.4;
  }
  combo(n: number) {
    if (n < 2) { this.comboEl.classList.remove('show'); return; }
    this.comboN.textContent = String(n);
    this.comboEl.classList.add('show');
    this.comboEl.classList.remove('pop'); void this.comboEl.offsetWidth; this.comboEl.classList.add('pop');
  }
  end(won: boolean, s: { time: number; maxCombo: number; taken: number }) {
    $('end-title').textContent = won ? 'VICTORY' : 'DEFEATED';
    $('end-sub').textContent = won ? 'The King of Embers is ash.' : 'The embers take you. Rise again.';
    const m = Math.floor(s.time / 60), sec = Math.floor(s.time % 60).toString().padStart(2, '0');
    const rank = !won ? '—' : s.taken === 0 ? 'S+' : s.taken < 25 ? 'S' : s.taken < 50 ? 'A' : s.taken < 75 ? 'B' : 'C';
    $('end-stats').innerHTML = `<div><span>TIME</span><b>${m}:${sec}</b></div><div><span>BEST COMBO</span><b>${s.maxCombo}</b></div><div><span>DAMAGE TAKEN</span><b>${s.taken}</b></div><div><span>RANK</span><b>${rank}</b></div>`;
    $('end').classList.toggle('won', won);
    $('end').classList.add('show');
  }
  hideEnd() { $('end').classList.remove('show'); }

  update(w: World, dt: number) {
    const p = Math.max(0, w.player.hp / PC.hp), b = Math.max(0, w.boss.hp / BC.hp);
    if (p < this.pLast) this.pHold = 0.45; if (b < this.bLast) this.bHold = 0.45;
    if (p > this.pChipV) this.pChipV = p; if (b > this.bChipV) this.bChipV = b;
    this.pLast = p; this.bLast = b;
    this.pHold -= dt; this.bHold -= dt;
    if (this.pHold <= 0) this.pChipV = Math.max(p, this.pChipV - dt * 0.6);
    if (this.bHold <= 0) this.bChipV = Math.max(b, this.bChipV - dt * 0.35);
    this.pFill.style.transform = `scaleX(${p})`; this.pChip.style.transform = `scaleX(${this.pChipV})`;
    this.bFill.style.transform = `scaleX(${b})`; this.bChip.style.transform = `scaleX(${this.bChipV})`;
    $('b-bar').classList.toggle('p2', w.boss.phase === 2);
    $('p-bar').classList.toggle('low', p < 0.3);
    const cd = Math.max(0, w.player.specialCd) / PC.specialCooldown;
    this.skill.style.setProperty('--cd', String(cd));
    this.skill.classList.toggle('ready', cd <= 0);
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.bannerEl.classList.remove('show'); }
  }
}
