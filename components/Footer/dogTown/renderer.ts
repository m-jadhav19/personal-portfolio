import { COAT, DOG_HEIGHT, DOG_WIDTH, DOGS, type Dog, type DogId } from "./dogs";
import { clamp, mulberry32, ZOOM_SECONDS } from "./rules";
import {
  BIRD_FRAMES,
  BONE,
  CLOUD_LARGE,
  CLOUD_SMALL,
  HEART,
  PIGEON_FRAMES,
  WOOF,
  type Sprite,
} from "./sprites";
import type { DogWorld, Obstacle, WorldEvent } from "./world";

export type Rgb = readonly [number, number, number];

export type Palette = {
  /** Things that can hit you, and the dog. */
  ink: Rgb;
  /** Things worth grabbing, and lit windows. */
  paper: Rgb;
  /** The flat color behind the town. Every other tone is mixed from it. */
  base: Rgb;
};

type Tones = Record<
  | "ink"
  | "paper"
  | "sky"
  | "far"
  | "farLight"
  | "near"
  | "nearDim"
  | "nearLight"
  | "road"
  | "sheen"
  | "speckle",
  string
>;

type Layer = { canvas: HTMLCanvasElement; parallax: number };

type Particle = {
  sprite: Sprite | null;
  /** Side of the square when there is no sprite. */
  size: number;
  tone: "ink" | "paper";
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
};

const GROUND_MARGIN = 5;
const TOWN_HEIGHT = 84;

function mix(from: Rgb, to: Rgb, amount: number) {
  const channel = (i: 0 | 1 | 2) => Math.round(from[i] + (to[i] - from[i]) * amount);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

function createSurface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

/**
 * Paints a `DogWorld`. Sprites and town strips are kept at one pixel per art
 * pixel and scaled up on draw, so they stay sharp and cost very little memory.
 */
export class DogTownRenderer {
  /** Screen pixels per art pixel. */
  px = 3;

  private readonly ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private tones: Tones;
  private night = false;
  private dog: Dog = DOGS.black;
  private layers: { far: Layer; near: Layer; ground: Layer } | null = null;
  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private readonly spriteIds = new Map<Sprite, number>();
  private readonly rng: () => number;
  private readonly seed: number;

  private clock = 0;
  private stride = 0;
  private shake = 0;
  private particles: Particle[] = [];
  private birds: { x: number; y: number; speed: number }[] = [];
  private nextBirdIn = 5;
  private clouds: { sprite: Sprite; x: number; y: number; drift: number }[] = [];
  private stars: { x: number; y: number; phase: number }[] = [];
  private trail: number[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    private palette: Palette,
    private readonly options: { reducedMotion: boolean },
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.seed = Math.floor(Math.random() * 0xffffffff);
    this.rng = mulberry32(this.seed);
    this.tones = this.mixTones();
  }

  get worldWidth() {
    return Math.ceil(this.width / this.px);
  }

  private get groundY() {
    return Math.floor(this.height / this.px) - GROUND_MARGIN;
  }

  resize(width: number, height: number, dpr: number) {
    const { canvas } = this.ctx;
    this.width = width;
    this.height = height;
    this.dpr = clamp(dpr, 1, 2);
    this.px = width < 640 ? 2 : 3;
    canvas.width = Math.round(width * this.dpr);
    canvas.height = Math.round(height * this.dpr);
    this.build();
  }

  setPalette(palette: Palette) {
    if (JSON.stringify(palette) === JSON.stringify(this.palette)) return;
    this.palette = palette;
    this.build();
  }

  setDog(id: DogId) {
    this.dog = DOGS[id];
  }

  setNight(night: boolean) {
    if (night === this.night) return;
    this.night = night;
    this.build();
  }

  /** Move everything that is only for show. */
  animate(world: DogWorld, dt: number) {
    this.clock += dt;
    this.stride += dt * (world.speed / 84);
    this.shake = Math.max(0, this.shake - dt);

    for (const cloud of this.clouds) {
      cloud.x -= (world.speed * 0.05 + cloud.drift) * dt;
      if (cloud.x + cloud.sprite.width < 0) {
        cloud.x = this.worldWidth + this.rng() * 40;
      }
    }

    for (const bird of this.birds) {
      bird.x -= (world.speed * 0.3 + bird.speed) * dt;
    }
    this.birds = this.birds.filter((bird) => bird.x > -8);
    this.nextBirdIn -= dt;
    if (this.nextBirdIn <= 0) {
      this.nextBirdIn = 7 + this.rng() * 9;
      this.birds.push({
        x: this.worldWidth + 8,
        y: this.skyY(0.35 + this.rng() * 0.4),
        speed: 16 + this.rng() * 14,
      });
    }

    for (const particle of this.particles) {
      particle.life += dt;
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);

    if (world.zoom > 0) {
      this.trail.unshift(world.dogLift);
      this.trail.length = Math.min(this.trail.length, 9);
    } else if (this.trail.length > 0) {
      this.trail.pop();
    }
  }

  /* ─── Effects ──────────────────────────────────────────────────────────── */

  react(event: WorldEvent, world: DogWorld) {
    const dogFront = world.dogX + DOG_WIDTH;
    const dogTop = this.groundY - world.dogLift - DOG_HEIGHT;

    switch (event.type) {
      case "start":
      case "zoom":
        this.say(WOOF, dogFront - 6, dogTop - 8);
        break;
      case "jump":
        this.burst(world.dogX + 8, this.groundY - 1, 3, "ink", 20);
        break;
      case "land":
        this.burst(world.dogX + 14, this.groundY - 1, 5, "ink", 34);
        break;
      case "bone":
        this.burst(event.x + 5, this.groundY - event.lift - 3, 6, "paper", 46);
        break;
      case "heart":
        this.say(HEART, event.x, this.groundY - event.lift - 14);
        break;
      case "hit":
        if (!this.options.reducedMotion && world.mode !== "roam") this.shake = 0.24;
        this.burst(event.x, this.groundY - 6, 10, "ink", 70);
        break;
      case "smash":
        this.burst(event.x, this.groundY - event.lift - 6, 12, "paper", 90);
        break;
      case "pet":
        for (let i = 0; i < 3; i += 1) {
          this.particles.push({
            sprite: HEART,
            size: 1,
            tone: "paper",
            x: world.dogX + 12 + i * 8,
            y: dogTop - 6 - (i % 2) * 5,
            vx: (i - 1) * 5,
            vy: -13 - i * 2,
            gravity: 0,
            life: -i * 0.14,
            maxLife: 1.1,
          });
        }
        break;
    }
  }

  clearEffects() {
    this.particles = [];
    this.trail = [];
  }

  private say(sprite: Sprite, x: number, y: number) {
    this.particles.push({
      sprite,
      size: 1,
      tone: "paper",
      x,
      y,
      vx: 0,
      vy: -14,
      gravity: 0,
      life: 0,
      maxLife: 0.8,
    });
  }

  private burst(
    x: number,
    y: number,
    count: number,
    tone: Particle["tone"],
    power: number,
  ) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        sprite: null,
        size: this.rng() < 0.4 ? 2 : 1,
        tone,
        x,
        y,
        vx: (this.rng() - 0.6) * power * 2,
        vy: -this.rng() * power,
        gravity: 160,
        life: 0,
        maxLife: 0.3 + this.rng() * 0.3,
      });
    }
  }

  /* ─── Static art, rebuilt when size, colors or time of day change ───────── */

  private mixTones(): Tones {
    const { ink, paper, base } = this.palette;
    const rgb = ([r, g, b]: Rgb): Rgb => [r, g, b];
    const channels = (color: string) =>
      rgb(color.match(/\d+/g)!.map(Number) as unknown as Rgb);
    const far = mix(base, ink, this.night ? 0.24 : 0.14);
    const near = mix(base, ink, this.night ? 0.4 : 0.3);
    return {
      ink: mix(ink, ink, 0),
      paper: mix(paper, paper, 0),
      sky: mix(base, paper, 0.2),
      far,
      farLight: mix(channels(far), paper, this.night ? 0.42 : 0.16),
      near,
      nearDim: mix(channels(near), paper, this.night ? 0.3 : 0.2),
      nearLight: mix(channels(near), paper, this.night ? 0.78 : 0.42),
      road: mix(base, ink, 0.62),
      sheen: mix(ink, paper, 0.3),
      speckle: mix(paper, ink, 0.22),
    };
  }

  private skyY(fraction: number) {
    return Math.round(this.groundY * fraction * 0.55);
  }

  private build() {
    this.tones = this.mixTones();
    this.sprites.clear();
    if (this.width === 0 || this.height === 0) return;

    const rng = mulberry32(this.seed);
    // Different loop lengths, so the seams never line up on screen.
    this.layers = {
      far: this.buildFar(rng, Math.max(Math.round(this.worldWidth * 2.3), 780)),
      near: this.buildNear(rng, Math.max(Math.round(this.worldWidth * 2.9), 1040)),
      ground: this.buildGround(rng, Math.max(Math.round(this.worldWidth * 1.6), 560)),
    };

    const cloudCount = this.worldWidth > 420 ? 5 : 3;
    this.clouds = Array.from({ length: cloudCount }, (_, i) => ({
      sprite: i % 2 ? CLOUD_LARGE : CLOUD_SMALL,
      x: ((i + rng() * 0.6) / cloudCount) * this.worldWidth,
      y: this.skyY(0.25 + rng() * 0.6),
      drift: 1.5 + rng() * 2.5,
    }));

    this.stars = Array.from({ length: Math.round(this.worldWidth / 12) }, () => ({
      x: rng() * this.worldWidth,
      y: this.skyY(rng() * 1.1),
      phase: rng() * Math.PI * 2,
    }));
  }

  /** Fill that wraps around a looping strip, so its ends join up. */
  private wrapFill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    tone: string,
  ) {
    const length = ctx.canvas.width;
    ctx.fillStyle = tone;
    let cursor = ((x % length) + length) % length;
    let left = width;
    while (left > 0) {
      const slice = Math.min(left, length - cursor);
      ctx.fillRect(cursor, y, slice, height);
      left -= slice;
      cursor = 0;
    }
  }

  private buildFar(rng: () => number, length: number): Layer {
    const { canvas, ctx } = createSurface(length, TOWN_HEIGHT);
    const { far, farLight } = this.tones;
    const fill = (x: number, y: number, w: number, h: number, tone: string) =>
      this.wrapFill(ctx, x, y, w, h, tone);

    let x = 0;
    while (x < length) {
      const width = Math.min(14 + Math.floor(rng() * 28), length - x);
      const height = 24 + Math.floor(rng() * 44);
      const top = TOWN_HEIGHT - height;
      fill(x, top, width, height, far);

      const roof = rng();
      if (roof < 0.22) {
        fill(x + Math.floor(width / 2), top - 7, 1, 7, far);
      } else if (roof < 0.4 && width > 16) {
        // Water tank on legs
        fill(x + 3, top - 6, 7, 4, far);
        fill(x + 4, top - 2, 1, 2, far);
        fill(x + 8, top - 2, 1, 2, far);
      }

      for (let row = top + 3; row < TOWN_HEIGHT - 5; row += 5) {
        for (let col = 3; col + 2 <= width - 2; col += 4) {
          if (rng() < 0.36) fill(x + col, row, 2, 3, farLight);
        }
      }
      x += width + Math.floor(rng() * 4);
    }
    return { canvas, parallax: 0.2 };
  }

  private buildNear(rng: () => number, length: number): Layer {
    const { canvas, ctx } = createSurface(length, TOWN_HEIGHT);
    const { near, nearDim, nearLight } = this.tones;
    const ground = TOWN_HEIGHT;
    const fill = (x: number, y: number, w: number, h: number, tone = near) =>
      this.wrapFill(ctx, x, y, w, h, tone);

    const house = (x: number) => {
      const width = 26 + Math.floor(rng() * 12);
      const top = ground - 15 - Math.floor(rng() * 7);
      const roof = Math.floor(width / 3);
      fill(x, top, width, ground - top);
      for (let i = 0; i < roof; i += 1) {
        const inset = Math.round((i * width) / 2 / roof);
        fill(x - 2 + inset, top - 1 - i, width + 4 - inset * 2, 1);
      }
      fill(x + width - 8, top - roof, 4, roof);
      fill(x + 4, ground - 9, 5, 9, nearDim);
      fill(x + width - 11, top + 4, 6, 5, nearLight);
      fill(x + width - 8, top + 4, 1, 5);
      return width;
    };

    const shop = (x: number) => {
      const width = 30 + Math.floor(rng() * 4) * 4;
      const top = ground - 23;
      fill(x, top, width, 23);
      fill(x - 1, top - 2, width + 2, 2);
      fill(x + 3, ground - 10, width - 13, 8, nearLight);
      fill(x + width - 8, ground - 10, 5, 10, nearDim);
      for (let col = 0; col < width; col += 4) {
        fill(x + col, ground - 16, 2, 4, nearLight);
        fill(x + col + 2, ground - 16, 2, 4, nearDim);
      }
      return width;
    };

    const tree = (x: number) => {
      const radius = 6 + Math.floor(rng() * 4);
      const center = x + radius;
      const middle = ground - 9 - radius;
      fill(center - 1, ground - 12, 3, 12);
      for (let dy = -radius; dy <= radius; dy += 1) {
        const half = Math.round(Math.sqrt(radius * radius - dy * dy));
        fill(center - half, middle + dy, half * 2 + 1, 1);
      }
      return radius * 2 + 2;
    };

    const lamp = (x: number) => {
      fill(x, ground - 30, 2, 30);
      fill(x, ground - 31, 8, 2);
      fill(x + 5, ground - 29, 4, 2, nearLight);
      return 9;
    };

    const kinds = [house, tree, shop, lamp, tree, house, lamp];
    let x = 4;
    let index = Math.floor(rng() * kinds.length);
    while (x < length - 50) {
      x += kinds[index % kinds.length](x) + 5 + Math.floor(rng() * 16);
      index += 1 + Math.floor(rng() * 2);
    }
    tree(length - 24);
    return { canvas, parallax: 0.5 };
  }

  private buildGround(rng: () => number, length: number): Layer {
    const { canvas, ctx } = createSurface(length, GROUND_MARGIN);
    this.wrapFill(ctx, 0, 0, length, 1, this.tones.ink);
    for (let i = 0; i < length / 9; i += 1) {
      const x = Math.floor(rng() * length);
      const y = 2 + Math.floor(rng() * 3);
      this.wrapFill(ctx, x, y, 1 + Math.floor(rng() * 4), 1, this.tones.road);
    }
    return { canvas, parallax: 1 };
  }

  /* ─── Drawing ──────────────────────────────────────────────────────────── */

  draw(world: DogWorld) {
    if (!this.layers) return;
    const { ctx, groundY } = this;
    const scale = this.dpr * this.px;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const jolt = this.shake > 0 ? Math.round(Math.sin(this.shake * 70) * 2) : 0;
    ctx.setTransform(scale, 0, 0, scale, 0, jolt * scale);
    ctx.imageSmoothingEnabled = false;

    this.drawSky(world);
    this.drawLayer(this.layers.far, world.scroll, groundY - TOWN_HEIGHT);
    this.drawLayer(this.layers.near, world.scroll, groundY - TOWN_HEIGHT);
    this.drawLayer(this.layers.ground, world.scroll, groundY);

    for (const obstacle of world.obstacles) this.drawObstacle(obstacle);
    for (const pickup of world.pickups) {
      const sprite = pickup.kind === "bone" ? BONE : HEART;
      const bob = Math.round(Math.sin(pickup.phase));
      this.drawSprite(sprite, pickup.x, groundY - pickup.lift - sprite.height + bob, "ink");
    }
    this.drawDog(world);
    this.drawParticles();
    ctx.globalAlpha = 1;
  }

  /** Whole device pixels keep scrolling smooth without blurring the art. */
  private snap(value: number) {
    const scale = this.dpr * this.px;
    return Math.round(value * scale) / scale;
  }

  private drawSky(world: DogWorld) {
    const { ctx, tones, worldWidth } = this;
    // Narrow screens need the middle of the sky for the start panel.
    const orbX = Math.round(worldWidth * (worldWidth < 320 ? 0.84 : 0.64));
    const orbY = this.skyY(0.72);
    const radius = 11;

    if (this.night) {
      ctx.fillStyle = tones.paper;
      const drift = world.scroll * 0.03;
      for (const star of this.stars) {
        const x = (((star.x - drift) % worldWidth) + worldWidth) % worldWidth;
        ctx.globalAlpha = 0.4 + 0.3 * Math.sin(this.clock * 1.5 + star.phase);
        ctx.fillRect(Math.round(x), star.y, 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = tones.sky;
    for (let dy = -radius; dy <= radius; dy += 1) {
      const half = Math.round(Math.sqrt(radius * radius - dy * dy));
      let left = orbX - half;
      if (this.night) {
        // Bite a second circle out of the disc for a crescent.
        const bite = radius * radius - (dy + 2) * (dy + 2);
        if (bite > 0) left = Math.max(left, orbX - 6 + Math.round(Math.sqrt(bite)));
      }
      const width = orbX + half + 1 - left;
      if (width > 0) ctx.fillRect(left, orbY + dy, width, 1);
    }

    for (const cloud of this.clouds) {
      this.drawImage(this.spriteImage(cloud.sprite, "tone"), cloud.x, cloud.y);
    }
    for (const bird of this.birds) {
      const frame = BIRD_FRAMES[Math.floor(this.clock / 0.18) % BIRD_FRAMES.length];
      this.drawSprite(frame, bird.x, bird.y);
    }
  }

  private drawLayer(layer: Layer, scroll: number, y: number) {
    const { width } = layer.canvas;
    const offset = -((scroll * layer.parallax) % width);
    for (let x = offset; x < this.worldWidth; x += width) {
      this.ctx.drawImage(layer.canvas, this.snap(x), y);
    }
  }

  private drawObstacle(obstacle: Obstacle) {
    const { ctx, groundY } = this;
    const { x, lift, launched, age, flying } = obstacle;
    const sprite =
      flying && !launched
        ? PIGEON_FRAMES[Math.floor(this.clock / 0.14) % PIGEON_FRAMES.length]
        : obstacle.sprite;
    const y = groundY - lift - sprite.height;
    if (!launched) {
      this.drawSprite(sprite, x, y);
      return;
    }

    ctx.save();
    ctx.translate(x + sprite.width / 2, y + sprite.height / 2);
    // Quarter turns keep the pixels square while it tumbles.
    ctx.rotate((Math.floor(age / 0.09) % 4) * (Math.PI / 2));
    ctx.drawImage(this.spriteImage(sprite), -sprite.width / 2, -sprite.height / 2);
    ctx.restore();
  }

  private dogSprite(world: DogWorld) {
    if (!world.grounded) return this.dog.leap;
    if (world.speed < 14) return this.dog.sit;
    if (world.ducking) {
      return this.dog.low[Math.floor(this.stride / 0.1) % this.dog.low.length];
    }
    return this.dog.run[Math.floor(this.stride / 0.085) % this.dog.run.length];
  }

  private drawDog(world: DogWorld) {
    const { ctx, groundY, tones } = this;
    const sprite = this.dogSprite(world);
    const y = (lift: number) => groundY - lift - sprite.height;

    if (world.zoom > 0 && !this.options.reducedMotion) {
      ctx.fillStyle = tones.paper;
      for (let i = 0; i < 9; i += 1) {
        const run = (this.clock * (260 + i * 37) + i * 71) % (this.worldWidth + 60);
        const lineY = groundY - 3 - ((i * 23) % 53);
        ctx.fillRect(Math.round(this.worldWidth - run), lineY, 14 + (i % 3) * 8, 1);
      }
    }
    for (const [index, alpha] of [[8, 0.2], [4, 0.4]] as const) {
      const lift = this.trail[index];
      if (lift === undefined) continue;
      ctx.globalAlpha = alpha;
      this.drawSprite(sprite, world.dogX - index * 2.5, y(lift), this.dog.outline);
    }
    ctx.globalAlpha = 1;

    // Flash after a hit, and as the zoomies run out.
    const ending = world.zoom > 0 && world.zoom < ZOOM_SECONDS * 0.22;
    const flashing = world.mode !== "roam" && (world.invulnerable > 0 || ending);
    if (flashing && Math.floor(this.clock * 11) % 2 === 0) ctx.globalAlpha = 0.35;
    this.drawSprite(sprite, world.dogX, y(world.dogLift), this.dog.outline);
    ctx.globalAlpha = 1;
  }

  private drawParticles() {
    const { ctx, tones } = this;
    for (const particle of this.particles) {
      if (particle.life < 0) continue;
      const progress = particle.life / particle.maxLife;
      if (particle.sprite) {
        ctx.globalAlpha = 1 - progress ** 3;
        this.drawSprite(particle.sprite, particle.x, particle.y, "ink");
        continue;
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = tones[particle.tone];
      ctx.fillRect(
        Math.round(particle.x),
        Math.round(particle.y),
        particle.size,
        particle.size,
      );
    }
    ctx.globalAlpha = 1;
  }

  private drawSprite(
    sprite: Sprite,
    x: number,
    y: number,
    outline?: "ink" | "paper",
  ) {
    const pad = outline ? 1 : 0;
    this.drawImage(this.spriteImage(sprite, outline), x - pad, y - pad);
  }

  private drawImage(image: HTMLCanvasElement, x: number, y: number) {
    this.ctx.drawImage(image, this.snap(x), this.snap(y));
  }

  /** `outline` adds a one pixel rim, `tone` paints the sprite in sky color. */
  private spriteImage(sprite: Sprite, style?: "ink" | "paper" | "tone") {
    let id = this.spriteIds.get(sprite);
    if (id === undefined) {
      id = this.spriteIds.size;
      this.spriteIds.set(sprite, id);
    }
    const key = `${id}:${style ?? ""}`;
    const cached = this.sprites.get(key);
    if (cached) return cached;

    const { tones } = this;
    const pad = style === "ink" || style === "paper" ? 1 : 0;
    const { canvas, ctx } = createSurface(
      sprite.width + pad * 2,
      sprite.height + pad * 2,
    );
    const colors: Record<string, string> = {
      "#": tones.ink,
      o: tones.paper,
      s: tones.sheen,
      g: tones.speckle,
      b: mix(COAT.b, COAT.b, 0),
      d: mix(COAT.d, COAT.d, 0),
      a: mix(COAT.a, COAT.a, 0),
    };
    const paint = (dx: number, dy: number, tone?: string) => {
      sprite.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x += 1) {
          if (row[x] === ".") continue;
          ctx.fillStyle = tone ?? colors[row[x]];
          ctx.fillRect(x + pad + dx, y + pad + dy, 1, 1);
        }
      });
    };

    if (style === "ink" || style === "paper") {
      const rim = tones[style];
      paint(-1, 0, rim);
      paint(1, 0, rim);
      paint(0, -1, rim);
      paint(0, 1, rim);
    }
    paint(0, 0, style === "tone" ? tones.sky : undefined);
    this.sprites.set(key, canvas);
    return canvas;
  }
}
