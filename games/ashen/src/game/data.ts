import heroJson from '../assets/ashen.json';
import bossJson from '../assets/scarface.json';
import type { Frame } from '../render/sprite';

// Atlas frames + animation clips. A clip lists [row, index] frames with a duration each;
// `hits` marks the frames where an attack becomes active, `move` adds root motion (px/s).

export interface HitDef { dmg: number; weight: 'light' | 'med' | 'heavy'; kb: number; poise: number; tag?: string }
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

const hf = heroJson.frames as Record<string, number[][]>;
const bf = bossJson.frames as unknown as Record<string, (number | number[] | null)[][]>;

export const HERO_FRAMES: Record<string, Frame[]> = Object.fromEntries(
  Object.entries(hf).map(([k, v]) => [k, v.map(([x, y, w, h, ax]) => ({ x, y, w, h, ax }))]));

export const BOSS_FRAMES: Record<string, BossFrame[]> = Object.fromEntries(
  Object.entries(bf).map(([k, v]) => [k, v.map(f => {
    const [x, y, w, h, ax, foot, hb] = f as [number, number, number, number, number, number, [number, number, number, number] | null];
    return { x, y, w, h, ax, foot, hb };
  })]));

const seq = (row: string, idx: number[]): [string, number][] => idx.map(i => [row, i]);

export const HERO: Record<string, Clip> = {
  idle: { frames: seq('idle', [0, 1, 2, 1]), ms: [210, 170, 210, 170], loop: true },
  runStart: { frames: seq('hop', [0]), ms: [45] },
  run: { frames: seq('hop', [1]), ms: [1000], loop: true },
  skid: { frames: seq('hop', [2]), ms: [95] },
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
    hits: { 2: { dmg: 13, weight: 'heavy', kb: 320, poise: 14, tag: 'kick' } }, move: { 1: 120, 2: 40 },
  },
  airKick: {
    frames: seq('highkick', [1, 2]), ms: [45, 260], whoosh: 0,
    hits: { 1: { dmg: 8, weight: 'med', kb: 160, poise: 7, tag: 'kick' } },
  },
  barrage: {
    frames: seq('kick', [0, 1, 2, 3, 4, 5]), ms: [40, 65, 60, 135, 80, 105], whoosh: 1, cancelFrom: 5,
    hits: {
      1: { dmg: 4, weight: 'light', kb: 40, poise: 3 },
      2: { dmg: 8, weight: 'med', kb: 150, poise: 8, tag: 'ember' },
      4: { dmg: 6, weight: 'heavy', kb: 260, poise: 9 },
    },
    move: { 1: 110, 2: 160, 3: 60, 4: 90 },
  },
  dash: { frames: seq('hop', [0, 1, 2]), ms: [28, 165, 70] },
  hurt: { frames: seq('hop', [0]), ms: [300] },
  dead: { frames: seq('jump', [4]), ms: [1000], loop: true },
};

export const COMBO = ['jab', 'cross', 'finisher'] as const;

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
