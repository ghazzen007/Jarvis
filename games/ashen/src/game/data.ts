import heroJson from '../assets/ashen.json';
import bossJson from '../assets/scarface.json';
import type { Frame } from '../render/sprite';

// Atlas frames + animation clips. A clip lists [row, index] frames with a duration each;
// `hits` marks the frames where an attack becomes active, `move` adds root motion (px/s).

/** box: fixed hitbox [x0, x1, y0, y1] (anchor-relative, facing right) for frames that draw no trail. */
export interface HitDef { dmg: number; weight: 'light' | 'med' | 'heavy'; kb: number; poise: number; tag?: string; box?: [number, number, number, number] }
export interface Clip {
  frames: [string, number][];
  ms: number[];
  loop?: boolean;
  hits?: Record<number, HitDef>;
  move?: Record<number, number>;
  whoosh?: number;           // frame index where the swing sound plays (just before contact)
  cancelFrom?: number;       // frame index from which other actions may cancel the recovery
}

export interface BossFrame extends Frame { foot: number; hb: [number, number, number, number] | null }

const hf = heroJson.frames as unknown as Record<string, (number | number[] | null)[][]>;
const bf = bossJson.frames as unknown as Record<string, (number | number[] | null)[][]>;

export const HERO_FRAMES: Record<string, Frame[]> = Object.fromEntries(
  Object.entries(hf).map(([k, v]) => [k, v.map(f => {
    const [x, y, w, h, ax, gy, hb] = f as [number, number, number, number, number, number, [number, number, number, number] | null];
    return { x, y, w, h, ax, gy, hb };
  })]));

export const BOSS_FRAMES: Record<string, BossFrame[]> = Object.fromEntries(
  Object.entries(bf).map(([k, v]) => [k, v.map(f => {
    const [x, y, w, h, ax, foot, hb] = f as [number, number, number, number, number, number, [number, number, number, number] | null];
    return { x, y, w, h, ax, foot, hb };
  })]));

const seq = (row: string, idx: number[]): [string, number][] => idx.map(i => [row, i]);

// Rows: jab/cross/jump/kick/highkick/hop come from the move sheet; idle2/run/blade/rush/rising
// from the move GIFs. Timing follows the feel rules: short wind-up, fast strike, held impact.
const BLADE = 'blade';
export const HERO: Record<string, Clip> = {
  idle: { frames: seq('idle2', [0, 1, 2, 3]), ms: [240, 200, 240, 200], loop: true },
  runStart: { frames: seq('run', [0]), ms: [50] },
  run: { frames: seq('run', [1, 2, 3]), ms: [92, 92, 92], loop: true },
  skid: { frames: seq('run', [0]), ms: [90] },
  squat: { frames: seq('jump', [0]), ms: [1000] },
  rise1: { frames: seq('jump', [1]), ms: [1000] },
  rise2: { frames: seq('jump', [2]), ms: [1000] },
  fall: { frames: seq('jump', [3]), ms: [1000] },
  land: { frames: seq('jump', [4]), ms: [75] },
  jab: {
    frames: seq('jab', [0, 1, 2, 3]), ms: [30, 45, 105, 95], whoosh: 1, cancelFrom: 3,
    hits: { 2: { dmg: 5, weight: 'light', kb: 90, poise: 4 } }, move: { 1: 60, 2: 30 },
  },
  cross: {
    frames: seq('cross', [0, 1, 2, 3, 4]), ms: [70, 40, 125, 85, 95], whoosh: 1, cancelFrom: 3,
    hits: { 2: { dmg: 8, weight: 'med', kb: 170, poise: 7 } }, move: { 1: 140, 2: 50 },
  },
  finisher: {
    frames: seq('highkick', [0, 1, 2, 3]), ms: [55, 65, 165, 140], whoosh: 1, cancelFrom: 3,
    hits: { 2: { dmg: 11, weight: 'med', kb: 220, poise: 10, tag: 'kick' } }, move: { 1: 120, 2: 40 },
  },
  // 4th press: arc punch -> sword cut -> spinning jump slash -> ground slam
  bladeRush: {
    frames: seq('rush', [0, 1, 2, 3]), ms: [70, 85, 100, 230], whoosh: 0, cancelFrom: 3,
    hits: {
      0: { dmg: 6, weight: 'light', kb: 80, poise: 5 },
      1: { dmg: 7, weight: 'med', kb: 120, poise: 6, tag: BLADE },
      2: { dmg: 8, weight: 'med', kb: 140, poise: 7, tag: BLADE },
      3: { dmg: 15, weight: 'heavy', kb: 360, poise: 16, tag: 'slam', box: [-34, 62, 0, 44] },
    },
    move: { 0: 140, 1: 110, 2: 90 },
  },
  airKick: {
    frames: seq('highkick', [1, 2]), ms: [45, 260], whoosh: 0,
    hits: { 1: { dmg: 8, weight: 'med', kb: 160, poise: 7, tag: 'kick' } },
  },
  // HIT while sprinting: the kick barrage from the sheet becomes a running attack
  barrage: {
    frames: seq('kick', [0, 1, 2, 3, 4, 5]), ms: [40, 65, 60, 135, 80, 105], whoosh: 1, cancelFrom: 5,
    hits: {
      1: { dmg: 4, weight: 'light', kb: 40, poise: 3 },
      2: { dmg: 8, weight: 'med', kb: 150, poise: 8, tag: 'ember' },
      4: { dmg: 6, weight: 'heavy', kb: 260, poise: 9 },
    },
    move: { 0: 120, 1: 150, 2: 160, 3: 60, 4: 90 },
  },
  // SKILL standing: draw -> lunge -> overhead arc -> spin arc -> thrust -> low finishing cut
  emberBlade: {
    frames: seq('blade', [0, 1, 2, 3, 4, 5, 6]), ms: [120, 55, 75, 80, 85, 190, 150], whoosh: 1, cancelFrom: 6,
    hits: {
      2: { dmg: 7, weight: 'med', kb: 60, poise: 6, tag: BLADE },
      3: { dmg: 7, weight: 'med', kb: 60, poise: 6, tag: BLADE },
      4: { dmg: 7, weight: 'med', kb: 80, poise: 6, tag: BLADE },
      5: { dmg: 13, weight: 'heavy', kb: 300, poise: 14, tag: BLADE },
    },
    move: { 1: 230, 2: 80, 3: 60, 4: 130 },
  },
  // SKILL while moving: dash-in draw cut -> rising arc -> leap -> air spin -> palm blast -> dash out
  risingFang: {
    frames: seq('rising', [0, 1, 2, 3, 4, 5, 6]), ms: [70, 85, 110, 95, 140, 85, 150], whoosh: 0, cancelFrom: 6,
    hits: {
      0: { dmg: 5, weight: 'light', kb: 60, poise: 5, tag: BLADE },
      1: { dmg: 8, weight: 'med', kb: 100, poise: 7, tag: BLADE },
      3: { dmg: 8, weight: 'med', kb: 120, poise: 7, tag: BLADE },
      4: { dmg: 12, weight: 'heavy', kb: 320, poise: 13, tag: 'palm', box: [0, 58, 40, 95] },
    },
    move: { 0: 420, 1: 240, 2: 50, 3: 70, 5: 300, 6: 60 },
  },
  dash: { frames: [['rush', 4], ['rising', 5], ['rising', 6]], ms: [28, 165, 80] },
  backDash: { frames: seq('hop', [0, 1, 2]), ms: [28, 165, 70] },
  hurt: { frames: seq('hop', [0]), ms: [300] },
  dead: { frames: seq('jump', [4]), ms: [1000], loop: true },
};

export const COMBO = ['jab', 'cross', 'finisher', 'bladeRush'] as const;

export interface BossClip { row: string; frames: number[]; ms: number[]; loop?: boolean }
export const BOSS: Record<string, BossClip> = {
  idle: { row: 'idle', frames: [0, 1, 2, 3], ms: [150, 150, 150, 150], loop: true },
  stalk: { row: 'dash', frames: [1, 2, 3, 2], ms: [95, 95, 95, 95], loop: true },
  roar: { row: 'aoe', frames: [0, 1, 1, 0], ms: [260, 520, 300, 200] },
  slash: { row: 'slash', frames: [0, 1, 2, 3], ms: [300, 110, 70, 300] },
  heavy: { row: 'heavy', frames: [0, 1, 2, 3, 4, 5], ms: [180, 150, 330, 100, 240, 260] },
  breath: { row: 'breath', frames: [0, 1, 2, 3, 4, 4, 4], ms: [180, 380, 110, 110, 180, 180, 220] },
  aoe: { row: 'aoe', frames: [0, 1, 2, 3, 4], ms: [240, 480, 160, 440, 260] },
  chargeTell: { row: 'dash', frames: [0], ms: [430] },
  charge: { row: 'dash', frames: [1, 2], ms: [60, 60], loop: true },
  chargeEnd: { row: 'dash', frames: [3], ms: [230] },
  leapSquat: { row: 'jump', frames: [0], ms: [300] },
  leapRise: { row: 'jump', frames: [1], ms: [1000], loop: true },
  leapAir: { row: 'jump', frames: [2], ms: [1000], loop: true },
  leapLand: { row: 'jump', frames: [3], ms: [300] },
  special: { row: 'special', frames: [0, 1, 2, 3, 4, 4], ms: [320, 110, 120, 140, 300, 200] },
  stagger: { row: 'hurt', frames: [0, 1, 2, 1], ms: [110, 260, 300, 240] },
  death: { row: 'death', frames: [0, 1, 2], ms: [260, 360, 99999] },
};
