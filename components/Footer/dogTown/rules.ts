import { DOG_RUN_FRAMES, type Sprite } from "./sprites";

/* World units are art pixels and seconds. */

export const ART_PX_PER_METER = 28;
export const DOG_WIDTH = DOG_RUN_FRAMES[0].width;
/** The part of the dog that can be hit. Forgiving: tail and snout are free. */
export const DOG_HITBOX = { left: 5, right: 25, standing: 16, ducking: 9 };

/* ─── Jump ───────────────────────────────────────────────────────────────── */

const TAP_JUMP_HEIGHT = 26;
export const GRAVITY = 520;
export const JUMP_VELOCITY = Math.sqrt(2 * GRAVITY * TAP_JUMP_HEIGHT);
/** Holding the jump softens gravity on the way up, for a higher arc. */
export const HOLD_GRAVITY_SCALE = 0.66;
/** Ducking in the air drops the dog fast. */
export const DIVE_GRAVITY_SCALE = 3.2;
/** Time in the air for a tapped jump. */
export const TAP_AIR_TIME = (2 * JUMP_VELOCITY) / GRAVITY;

/** Times (rising, falling) at which a tapped jump passes `height`. */
export function jumpWindow(height: number) {
  const discriminant = JUMP_VELOCITY * JUMP_VELOCITY - 2 * GRAVITY * height;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  return {
    rise: (JUMP_VELOCITY - root) / GRAVITY,
    fall: (JUMP_VELOCITY + root) / GRAVITY,
  };
}

/** Spare time a tapped jump leaves when clearing something this size. */
export function jumpSlack(width: number, height: number, speed: number) {
  const window = jumpWindow(height);
  if (!window) return -1;
  const hitboxWidth = DOG_HITBOX.right - DOG_HITBOX.left;
  return window.fall - window.rise - (width + hitboxWidth) / speed;
}

/* ─── Pace ───────────────────────────────────────────────────────────────── */

export const ROAM_SPEED = 84;
const START_SPEED = 122;
const TOP_SPEED = 210;
const ACCELERATION = 1.5;
/** Narrow screens see less road, so cap the pace by reaction time instead. */
const MIN_SIGHT_SECONDS = 1.05;

export function playSpeed(elapsed: number, sightDistance: number) {
  const top = Math.min(TOP_SPEED, sightDistance / MIN_SIGHT_SECONDS);
  const start = Math.min(START_SPEED, top * 0.82);
  return Math.min(top, start + elapsed * ACCELERATION);
}

/* ─── Run ────────────────────────────────────────────────────────────────── */

export const MAX_LIVES = 3;
/** Bones needed to set off the zoomies. */
export const ZOOM_COST = 12;
export const ZOOM_SECONDS = 4.5;
export const ZOOM_SPEED_SCALE = 1.55;
export const PIGEONS_FROM_METERS = 60;
/** A spare heart shows up this often, only while one is missing. */
export const HEART_EVERY_METERS = 200;
/** Ignore restarts right after a run ends, so a late jump can't skip the score. */
export const RESTART_LOCK_SECONDS = 0.6;

/* ─── Helpers ────────────────────────────────────────────────────────────── */

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Small seeded random generator, so runs can be replayed in tests. */
export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted<T extends { sprite: Sprite; weight: number }>(
  pool: readonly T[],
  roll: number,
) {
  let left = roll * pool.reduce((sum, item) => sum + item.weight, 0);
  for (const item of pool) {
    left -= item.weight;
    if (left <= 0) return item.sprite;
  }
  return pool[pool.length - 1]?.sprite ?? null;
}
