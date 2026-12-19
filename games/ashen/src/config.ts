// All tuning numbers live here so the game's feel can be adjusted in one place.
// Units: logical pixels and seconds. World is y-up; GROUND is the floor line.

export const VIEW_H = 360;
export const ARENA_W = 940;
export const GROUND = 46;
export const SIM_DT = 1 / 60;

export const PLAYER = {
  hp: 120,
  runSpeed: 178,
  runAccel: 178 / 0.08,    // full speed in 0.08 s
  runDecel: 178 / 0.1,     // stop in 0.1 s
  airAccel: 178 / 0.14,
  jumpHeight: 84,
  jumpApexTime: 0.36,      // g = 2h/t², v = g·t
  fallGravityMul: 1.35,    // snappier fall
  apexGravityMul: 0.5,     // floaty peak while jump is held
  jumpCutMul: 0.5,         // release early = short hop
  jumpSquat: 0.045,
  buffer: 0.15,            // input buffer window
  dashSpeed: 360,
  dashCooldown: 0.32,
  specialCooldown: 1.3,
  hurtInvuln: 0.9,
  bodyHalf: 11,
  bodyHeight: 100,
};

export const BOSS = {
  hp: 540,
  poise: 46,               // stagger after this much damage in a short window
  bodyHalf: 38,
};

export const FEEL = {
  hitstopLight: 3 / 60,
  hitstopMed: 5 / 60,
  hitstopHeavy: 8 / 60,
  shakeLight: 0.18,        // trauma added (shake = trauma²)
  shakeHeavy: 0.42,
  maxShakePx: 7,
  comboWindow: 1.6,
};
