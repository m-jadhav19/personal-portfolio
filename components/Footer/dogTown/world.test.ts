import assert from "node:assert/strict";
import test from "node:test";

import { DOG_HEIGHT, DOG_IDS, DOG_WIDTH, DOGS } from "./dogs.ts";
import { MAX_LIVES, playSpeed, ZOOM_COST } from "./rules.ts";
import { DogWorld } from "./world.ts";

const FRAME = 1 / 60;
const DESKTOP = 480;
const PHONE = 195;

function startedWorld(seed: number, width = DESKTOP) {
  const world = new DogWorld({ seed });
  world.setViewWidth(width);
  world.start();
  return world;
}

function run(world: DogWorld, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds; t += FRAME) {
    each?.();
    world.step(FRAME);
  }
}

function peakOfJump(hold: boolean) {
  const world = startedWorld(1);
  let peak = 0;
  world.pressJump();
  if (!hold) world.releaseJump();
  run(world, 0.6, () => {
    peak = Math.max(peak, world.dogLift);
  });
  return peak;
}

for (const width of [DESKTOP, PHONE]) {
  test(`every road can be cleared without a hit at ${width} wide`, () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const world = startedWorld(seed, width);
      const seen = new Set<object>();
      run(world, 90, () => {
        world.autopilot();
        for (const obstacle of world.obstacles) seen.add(obstacle);
      });
      assert.equal(world.lives, MAX_LIVES, `seed ${seed} at ${world.meters} m`);
      assert.ok(seen.size > 45, `seed ${seed} only met ${seen.size} obstacles`);
      assert.ok(world.bones > 0);
    }
  });
}

test("a run without input ends after three hits and keeps the best", () => {
  const world = startedWorld(3);
  run(world, 30);
  assert.equal(world.mode, "over");
  assert.equal(world.lives, 0);
  assert.equal(world.best, world.meters);
  assert.equal(world.newBest, true);
});

test("a late jump press cannot skip the score", () => {
  const world = startedWorld(3);
  while (world.mode === "play") world.step(FRAME);
  assert.equal(world.start(), false);
  run(world, 0.7);
  assert.equal(world.start(), true);
  assert.equal(world.lives, MAX_LIVES);
  assert.equal(world.meters, 0);
});

test("holding the jump goes higher than a tap", () => {
  assert.ok(peakOfJump(true) > peakOfJump(false) + 8);
});

test("ducking in the air lands sooner", () => {
  const airTime = (dive: boolean) => {
    const world = startedWorld(1);
    world.pressJump();
    world.step(FRAME);
    world.setDuck(dive);
    let time = 0;
    while (!world.grounded) {
      world.step(FRAME);
      time += FRAME;
    }
    return time;
  };
  assert.ok(airTime(true) < airTime(false) * 0.7);
});

test("a full bone meter starts the zoomies, which smash obstacles", () => {
  const world = startedWorld(5);
  world.charge = ZOOM_COST - 1;
  world.pickups = [{ kind: "bone", x: world.dogX + 10, lift: 4, phase: 0 }];
  world.step(FRAME);
  assert.ok(world.zoom > 0);
  assert.equal(world.charge, 0);

  const smashed: string[] = [];
  run(world, 4, () => {
    smashed.push(...world.drainEvents().map((event) => event.type));
  });
  assert.ok(smashed.includes("smash"));
  assert.equal(world.lives, MAX_LIVES);
});

test("pausing freezes the run", () => {
  const world = startedWorld(1);
  run(world, 1);
  const { scroll } = world;
  world.pause();
  run(world, 1);
  assert.equal(world.scroll, scroll);
  world.resume();
  run(world, 0.1);
  assert.ok(world.scroll > scroll);
});

test("petting stops the stroll, then it carries on", () => {
  const world = new DogWorld({ seed: 1 });
  run(world, 0.2);
  world.pet();
  run(world, 1.5);
  assert.ok(world.speed < 1);
  run(world, 1);
  assert.ok(world.speed > 50);
});

test("narrow screens run slower so there is time to react", () => {
  assert.ok(playSpeed(60, 140) < playSpeed(60, 390));
});

test("both dogs are the same size in every pose", () => {
  for (const id of DOG_IDS) {
    const { run, leap, low, sit } = DOGS[id];
    for (const pose of [...run, leap, sit]) {
      assert.deepEqual([pose.width, pose.height], [DOG_WIDTH, DOG_HEIGHT]);
    }
    for (const pose of low) assert.equal(pose.height, 12);
  }
});
