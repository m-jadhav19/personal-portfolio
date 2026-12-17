import assert from "node:assert/strict";
import test from "node:test";

import { startThemeTransitionExit } from "./themeTransitionExit.ts";

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

test("completes after midpoint and reveal", async () => {
  const steps: string[] = [];
  const reveal = deferred();

  startThemeTransitionExit({
    prefersReducedMotion: false,
    onMidpoint: () => {
      steps.push("midpoint");
    },
    setTheme: () => {
      steps.push("theme");
    },
    playReveal: () => {
      steps.push("reveal-start");
      return reveal.promise;
    },
    unlockScroll: () => {
      steps.push("unlock");
    },
    onComplete: () => {
      steps.push("complete");
    },
  });

  await Promise.resolve();
  assert.deepEqual(steps, ["midpoint", "theme", "reveal-start"]);

  reveal.resolve();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(steps, [
    "midpoint",
    "theme",
    "reveal-start",
    "unlock",
    "complete",
  ]);
});

test("Strict Mode cleanup + retry still reaches onComplete", async () => {
  let completes = 0;
  let midpoints = 0;
  const firstReveal = deferred();

  const cancelFirst = startThemeTransitionExit({
    prefersReducedMotion: false,
    onMidpoint: () => {
      midpoints += 1;
    },
    setTheme: () => {},
    playReveal: () => firstReveal.promise,
    unlockScroll: () => {},
    onComplete: () => {
      completes += 1;
    },
  });

  await Promise.resolve();
  // Simulate React Strict Mode: cleanup cancels the first effect run.
  cancelFirst();
  firstReveal.resolve();
  await Promise.resolve();
  assert.equal(completes, 0);

  const secondReveal = deferred();
  startThemeTransitionExit({
    prefersReducedMotion: false,
    onMidpoint: () => {
      midpoints += 1;
    },
    setTheme: () => {},
    playReveal: () => secondReveal.promise,
    unlockScroll: () => {},
    onComplete: () => {
      completes += 1;
    },
  });

  await Promise.resolve();
  secondReveal.resolve();
  await Promise.resolve();
  await Promise.resolve();

  assert.equal(midpoints, 2);
  assert.equal(completes, 1);
});

test("reduced motion completes without reveal", async () => {
  const steps: string[] = [];

  startThemeTransitionExit({
    prefersReducedMotion: true,
    onMidpoint: () => {
      steps.push("midpoint");
    },
    setTheme: () => {
      steps.push("theme");
    },
    playReveal: async () => {
      steps.push("reveal");
    },
    unlockScroll: () => {
      steps.push("unlock");
    },
    onComplete: () => {
      steps.push("complete");
    },
  });

  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(steps, ["midpoint", "unlock", "complete"]);
});
