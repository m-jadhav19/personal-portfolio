import { DOG_WIDTH } from "./dogs";
import {
  ART_PX_PER_METER,
  clamp,
  DIVE_GRAVITY_SCALE,
  DOG_HITBOX,
  GRAVITY,
  HEART_EVERY_METERS,
  HOLD_GRAVITY_SCALE,
  JUMP_VELOCITY,
  jumpSlack,
  jumpWindow,
  MAX_LIVES,
  mulberry32,
  pickWeighted,
  PIGEONS_FROM_METERS,
  playSpeed,
  RESTART_LOCK_SECONDS,
  ROAM_SPEED,
  TAP_AIR_TIME,
  ZOOM_COST,
  ZOOM_SECONDS,
  ZOOM_SPEED_SCALE,
} from "./rules";
import {
  BARREL,
  BENCH,
  BONE,
  CACTUS,
  CAT,
  CONE,
  CRATE,
  FENCE,
  HEART,
  HYDRANT,
  PIGEON_FRAMES,
  ROCK,
  SCOOTER,
  SIGNPOST,
  TRASH_CAN,
  type Sprite,
} from "./sprites";

export type Mode = "roam" | "play" | "paused" | "over";

export type WorldEvent =
  | { type: "start" }
  | { type: "jump" }
  | { type: "land" }
  | { type: "bone"; x: number; lift: number }
  | { type: "heart"; x: number; lift: number }
  | { type: "hit"; x: number }
  | { type: "smash"; x: number; lift: number }
  | { type: "zoom" }
  | { type: "milestone" }
  | { type: "over"; newBest: boolean }
  | { type: "pet" };

export type Obstacle = {
  sprite: Sprite;
  x: number;
  lift: number;
  /** Flies at head height: duck under it. */
  flying: boolean;
  /** Knocked by the dog and tumbling out of the way. */
  launched: boolean;
  /** Seconds since it was launched. */
  age: number;
};

export type Pickup = {
  kind: "bone" | "heart";
  x: number;
  lift: number;
  phase: number;
};

const ROAM_POOL = [
  { sprite: HYDRANT, weight: 3 },
  { sprite: CAT, weight: 2 },
  { sprite: ROCK, weight: 2 },
  { sprite: CONE, weight: 2 },
];

const PLAY_POOL = [
  { sprite: HYDRANT, weight: 3 },
  { sprite: TRASH_CAN, weight: 3 },
  { sprite: CAT, weight: 2 },
  { sprite: FENCE, weight: 2 },
  { sprite: BENCH, weight: 2 },
  { sprite: ROCK, weight: 3 },
  { sprite: CONE, weight: 3 },
  { sprite: CRATE, weight: 2 },
  { sprite: BARREL, weight: 2 },
  { sprite: SCOOTER, weight: 2 },
  { sprite: CACTUS, weight: 2 },
  { sprite: SIGNPOST, weight: 2 },
];

const STEP_SECONDS = 1 / 120;
const PIGEON_LIFT = 13;
/** Extra height a jump should clear, so grazing a corner is not a hit. */
const CLEARANCE = 2;
const MIN_SLACK = 0.07;
const INVULNERABLE_SECONDS = 1.5;
const JUMP_BUFFER_SECONDS = 0.13;
const PET_SECONDS = 1.7;

/**
 * The game itself: no canvas, no DOM. The scene steps it, the renderer reads
 * it, and everything worth a sound or a particle comes out of `drainEvents`.
 */
export class DogWorld {
  mode: Mode = "roam";
  scroll = 0;
  speed = ROAM_SPEED;
  elapsed = 0;

  dogLift = 0;
  grounded = true;
  ducking = false;
  /** Seconds left of flashing after a hit. */
  invulnerable = 0;
  zoom = 0;
  petting = 0;

  lives = MAX_LIVES;
  bones = 0;
  charge = 0;
  best: number;
  newBest = false;

  obstacles: Obstacle[] = [];
  pickups: Pickup[] = [];

  private viewWidth = 480;
  private distance = 0;
  private velocity = 0;
  private holding = false;
  private duckHeld = false;
  private buffered = 0;
  private stagger = 0;
  private freeze = 0;
  private overFor = 0;
  /** Where the newest obstacle ends. Runs past the left edge on long gaps. */
  private roadEnd = 0;
  private nextGap = 0;
  private lastHeartAt = 0;
  private events: WorldEvent[] = [];
  private readonly rng: () => number;

  constructor(options: { seed?: number; best?: number } = {}) {
    this.rng = mulberry32(options.seed ?? Math.floor(Math.random() * 0xffffffff));
    this.best = options.best ?? 0;
  }

  get meters() {
    return Math.floor(this.distance / ART_PX_PER_METER);
  }

  get dogX() {
    return clamp(Math.round(this.viewWidth * 0.13), 12, 90);
  }

  setViewWidth(width: number) {
    this.viewWidth = width;
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  /* ─── Input ────────────────────────────────────────────────────────────── */

  start() {
    if (this.mode === "over" && this.overFor < RESTART_LOCK_SECONDS) return false;
    this.mode = "play";
    this.elapsed = 0;
    this.distance = 0;
    this.speed = playSpeed(0, this.sightDistance);
    this.lives = MAX_LIVES;
    this.bones = 0;
    this.charge = 0;
    this.zoom = 0;
    this.petting = 0;
    this.stagger = 0;
    this.invulnerable = 0;
    this.newBest = false;
    this.lastHeartAt = 0;
    this.obstacles = [];
    this.pickups = [];
    this.roadEnd = 0;
    this.nextGap = 0;
    this.releaseInput();
    this.events.push({ type: "start" });
    return true;
  }

  /** Back to the dog strolling through town on its own. */
  roam() {
    this.mode = "roam";
    this.zoom = 0;
    this.invulnerable = 0;
    this.pickups = [];
    this.releaseInput();
  }

  pause() {
    if (this.mode !== "play") return;
    this.mode = "paused";
    this.releaseInput();
  }

  resume() {
    if (this.mode === "paused") this.mode = "play";
  }

  pressJump() {
    if (this.mode !== "play") return;
    this.holding = true;
    this.buffered = JUMP_BUFFER_SECONDS;
  }

  releaseJump() {
    this.holding = false;
  }

  setDuck(held: boolean) {
    this.duckHeld = held && this.mode === "play";
  }

  /** A scratch behind the ears: the dog sits down for a moment. */
  pet() {
    if (this.mode !== "roam") return;
    this.petting = PET_SECONDS;
    this.events.push({ type: "pet" });
  }

  private releaseInput() {
    this.holding = false;
    this.duckHeld = false;
    this.ducking = false;
    this.buffered = 0;
  }

  /* ─── Simulation ───────────────────────────────────────────────────────── */

  step(seconds: number) {
    if (this.mode === "paused") return;
    const steps = Math.max(1, Math.ceil(clamp(seconds, 0, 0.05) / STEP_SECONDS));
    const dt = clamp(seconds, 0, 0.05) / steps;
    for (let i = 0; i < steps; i += 1) this.advance(dt);
  }

  private get sightDistance() {
    return this.viewWidth - this.dogX - DOG_WIDTH;
  }

  private advance(dt: number) {
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }

    this.elapsed += dt;
    this.updateSpeed(dt);
    const shift = this.speed * dt;
    this.scroll += shift;
    this.roadEnd -= shift;

    if (this.mode === "play") {
      const before = Math.floor(this.meters / 100);
      this.distance += shift;
      if (Math.floor(this.meters / 100) > before) {
        this.events.push({ type: "milestone" });
      }
    }

    this.moveDog(dt);
    this.moveObstacles(dt, shift);
    this.movePickups(dt, shift);
    if (this.mode === "over") return;

    this.spawn();
    if (this.mode === "roam") this.autopilot();
    this.collide();
  }

  private updateSpeed(dt: number) {
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.stagger = Math.max(0, this.stagger - dt);
    this.petting = Math.max(0, this.petting - dt);

    if (this.mode === "over") {
      this.overFor += dt;
      this.speed = Math.max(0, this.speed - 420 * dt);
      return;
    }

    if (this.mode === "roam") {
      const target = this.petting > 0 && this.grounded ? 0 : ROAM_SPEED;
      this.speed += (target - this.speed) * Math.min(1, dt * 10);
      return;
    }

    if (this.zoom > 0) {
      this.zoom = Math.max(0, this.zoom - dt);
      if (this.zoom === 0) this.invulnerable = 1;
    }

    const pace = playSpeed(this.elapsed, this.sightDistance);
    const scale =
      this.zoom > 0 ? ZOOM_SPEED_SCALE : this.stagger > 0 ? 0.72 : 1;
    this.speed += (pace * scale - this.speed) * Math.min(1, dt * 7);
  }

  private moveDog(dt: number) {
    this.buffered = Math.max(0, this.buffered - dt);
    if (this.grounded && this.buffered > 0) this.jump();

    if (!this.grounded) {
      let gravity = GRAVITY;
      if (this.duckHeld) gravity *= DIVE_GRAVITY_SCALE;
      else if (this.holding && this.velocity > 0) gravity *= HOLD_GRAVITY_SCALE;

      this.velocity -= gravity * dt;
      this.dogLift += this.velocity * dt;
      if (this.dogLift <= 0) {
        this.dogLift = 0;
        this.velocity = 0;
        this.grounded = true;
        this.events.push({ type: "land" });
      }
    }

    this.ducking = this.duckHeld && this.grounded;
  }

  private jump() {
    if (!this.grounded) return;
    this.buffered = 0;
    this.grounded = false;
    this.velocity = JUMP_VELOCITY;
    this.events.push({ type: "jump" });
  }

  private moveObstacles(dt: number, shift: number) {
    for (const obstacle of this.obstacles) {
      obstacle.x -= shift;
      if (!obstacle.launched) continue;
      obstacle.age += dt;
      obstacle.x += (this.speed + 130) * dt;
      obstacle.lift += (190 - obstacle.age * 420) * dt;
    }
    this.obstacles = this.obstacles.filter(
      (obstacle) => obstacle.x + obstacle.sprite.width > -24 && obstacle.lift > -40,
    );
  }

  private movePickups(dt: number, shift: number) {
    for (const pickup of this.pickups) {
      pickup.x -= shift;
      pickup.phase += dt * 4;
    }
    this.pickups = this.pickups.filter((pickup) => pickup.x > -12);
  }

  /* ─── Spawning ─────────────────────────────────────────────────────────── */

  private spawn() {
    const edge = this.viewWidth + 12;
    if (this.roadEnd > edge - this.nextGap) return;

    // Spacing uses the settled pace: zoomies must not stretch the road.
    const playing = this.mode === "play";
    const pace = playing
      ? playSpeed(this.elapsed, this.sightDistance)
      : ROAM_SPEED;

    const pigeon =
      playing && this.meters >= PIGEONS_FROM_METERS && this.rng() < 0.22;
    const end = pigeon ? this.addPigeon(edge) : this.addGroundPack(edge, pace);

    this.roadEnd = end;

    const rest = playing ? TAP_AIR_TIME + 0.2 : TAP_AIR_TIME + 1;
    const spread = playing ? 0.85 : 2.4;
    this.nextGap = pace * (rest + this.rng() * spread);
    if (playing) this.addPickups(edge, end, pigeon);
  }

  private addPigeon(x: number) {
    const sprite = PIGEON_FRAMES[0];
    this.addObstacle(sprite, x, PIGEON_LIFT, true);
    return x + sprite.width;
  }

  private addGroundPack(x: number, pace: number) {
    const playing = this.mode === "play";
    const fits = (width: number, height: number) =>
      jumpSlack(width, height + CLEARANCE, pace) > MIN_SLACK;
    const pool = (playing ? PLAY_POOL : ROAM_POOL).filter(({ sprite }) =>
      fits(sprite.width, sprite.height),
    );

    const first = pickWeighted(pool, this.rng()) ?? ROCK;
    this.addObstacle(first, x, 0, false);
    const end = x + first.width;
    if (!playing || this.rng() > 0.3) return end;

    const second = pickWeighted(pool, this.rng()) ?? ROCK;
    const width = first.width + 3 + second.width;
    if (!fits(width, Math.max(first.height, second.height))) return end;
    this.addObstacle(second, end + 3, 0, false);
    return x + width;
  }

  private addObstacle(sprite: Sprite, x: number, lift: number, flying: boolean) {
    this.obstacles.push({ sprite, x, lift, flying, launched: false, age: 0 });
  }

  private addPickups(start: number, end: number, pigeon: boolean) {
    const center = (start + end) / 2 - BONE.width / 2;

    if (
      this.lives < MAX_LIVES &&
      this.meters - this.lastHeartAt >= HEART_EVERY_METERS
    ) {
      this.lastHeartAt = this.meters;
      this.addPickup("heart", center, pigeon ? 3 : 30);
      return;
    }

    const roll = this.rng();
    if (roll < 0.34) {
      if (pigeon) {
        // A trail along the ground leads under the bird.
        for (let i = -1; i <= 1; i += 1) this.addPickup("bone", center + i * 15, 3);
      } else {
        // An arc traces the jump that clears the obstacle.
        this.addPickup("bone", center - 18, 25);
        this.addPickup("bone", center, 31);
        this.addPickup("bone", center + 18, 25);
      }
    } else if (roll < 0.56) {
      const middle = end + this.nextGap / 2 - BONE.width / 2;
      for (let i = -1; i <= 1; i += 1) this.addPickup("bone", middle + i * 15, 4);
    }
  }

  private addPickup(kind: Pickup["kind"], x: number, lift: number) {
    this.pickups.push({ kind, x, lift, phase: x * 0.08 });
  }

  /* ─── Autopilot ────────────────────────────────────────────────────────── */

  /**
   * Plays with tapped jumps and ducks only. Drives the strolling dog, and the
   * tests use it to prove every stretch of road can be cleared.
   */
  autopilot() {
    const dogRight = this.dogX + DOG_HITBOX.right;
    const dogLeft = this.dogX + DOG_HITBOX.left;
    const next = this.obstacles.find(
      (obstacle) =>
        !obstacle.launched &&
        obstacle.x + obstacle.sprite.width > dogLeft,
    );
    this.duckHeld = false;
    if (!next || !this.grounded || this.petting > 0) return;

    const timeToEnter = (next.x - dogRight) / this.speed;
    if (next.flying) {
      this.duckHeld = timeToEnter < 0.12;
      return;
    }
    const window = jumpWindow(next.sprite.height + CLEARANCE);
    if (window && timeToEnter <= window.rise + 0.02) this.jump();
  }

  /* ─── Collisions ───────────────────────────────────────────────────────── */

  private collide() {
    const left = this.dogX + DOG_HITBOX.left;
    const right = this.dogX + DOG_HITBOX.right;
    const bottom = this.dogLift;
    const top =
      bottom + (this.ducking ? DOG_HITBOX.ducking : DOG_HITBOX.standing);

    this.pickups = this.pickups.filter((pickup) => {
      const { width, height } = pickup.kind === "bone" ? BONE : HEART;
      const touched =
        pickup.x < right + 3 &&
        pickup.x + width > left - 3 &&
        pickup.lift < top + 3 &&
        pickup.lift + height > bottom;
      if (touched) this.collect(pickup);
      return !touched;
    });

    for (const obstacle of this.obstacles) {
      if (obstacle.launched) continue;
      const { sprite, x, lift } = obstacle;
      const touching =
        x + 1 < right &&
        x + sprite.width - 1 > left &&
        lift + 1 < top &&
        lift + sprite.height - 1 > bottom;
      if (!touching) continue;

      if (this.zoom > 0) {
        obstacle.launched = true;
        this.events.push({ type: "smash", x: x + sprite.width / 2, lift });
      } else if (this.invulnerable <= 0) {
        this.hit(obstacle);
        return;
      }
    }
  }

  private collect(pickup: Pickup) {
    this.events.push({ type: pickup.kind, x: pickup.x, lift: pickup.lift });
    if (pickup.kind === "heart") {
      this.lives = Math.min(MAX_LIVES, this.lives + 1);
      return;
    }
    this.bones += 1;
    if (this.zoom > 0) return;
    this.charge += 1;
    if (this.charge < ZOOM_COST) return;
    this.charge = 0;
    this.zoom = ZOOM_SECONDS;
    this.events.push({ type: "zoom" });
  }

  private hit(obstacle: Obstacle) {
    obstacle.launched = true;
    this.invulnerable = INVULNERABLE_SECONDS;
    this.events.push({ type: "hit", x: obstacle.x });
    if (this.mode !== "play") return;

    this.stagger = 0.7;
    this.freeze = 0.09;
    this.lives -= 1;
    if (this.lives > 0) return;

    this.mode = "over";
    this.overFor = 0;
    this.invulnerable = 0;
    this.releaseInput();
    this.newBest = this.meters > this.best;
    this.best = Math.max(this.best, this.meters);
    this.events.push({ type: "over", newBest: this.newBest });
  }
}
