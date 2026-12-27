"use client";

import { useEffect, useRef, useState } from "react";

import { bindIdleAwareTicker } from "@/lib/animationPerf";
import { isDestroyEggActive } from "@/lib/easterEggs/destroy/isActive";
import { scrollPageTo } from "@/lib/smoothScroll";

import {
  IconToggle,
  INITIAL_HUD,
  releaseSpaceBar,
  RunPanel,
  RunStatus,
  type HudState,
} from "./DogTownHud";
import { DOG_IDS, DOG_WIDTH, type DogId } from "./dogTown/dogs";
import { DogTownRenderer, type Palette, type Rgb } from "./dogTown/renderer";
import { ZOOM_COST, ZOOM_SECONDS } from "./dogTown/rules";
import { DogTownSound } from "./dogTown/sound";
import { DogWorld } from "./dogTown/world";
import styles from "./DogTownScene.module.css";

type DogTownSceneProps = {
  dogNames: Record<DogId, string>;
  timezone: string;
};

type Controls = {
  play: () => void;
  resume: () => void;
  togglePause: () => void;
  toggleSound: () => void;
  chooseDog: (id: DogId) => void;
  pet: () => void;
};

const BEST_KEY = "dog-town-best-meters";
const DOG_KEY = "dog-town-dog";
const JUMP_KEYS = new Set(["Space", "ArrowUp", "KeyW"]);
const DUCK_KEYS = new Set(["ArrowDown", "KeyS"]);
const PAUSE_KEYS = new Set(["Escape", "KeyP"]);
const INTERACTIVE =
  "a, button, input, textarea, select, summary, [contenteditable]";
/** Downward travel, in screen pixels, that turns a touch into a duck. */
const SWIPE_DISTANCE = 18;

function isNightIn(timezone: string) {
  let hour = new Date().getHours();
  try {
    hour = Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hourCycle: "h23",
        timeZone: timezone,
      }).format(new Date()),
    );
  } catch {
    // Unknown zone: the visitor's own clock will do.
  }
  return hour >= 19 || hour < 6;
}

function readBest() {
  try {
    const best = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(best) && best > 0 ? Math.floor(best) : 0;
  } catch {
    return 0;
  }
}

function writeBest(best: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Storage is blocked: the best lasts for this visit.
  }
}

function readDog(): DogId {
  try {
    const saved = window.localStorage.getItem(DOG_KEY);
    return DOG_IDS.find((id) => id === saved) ?? "black";
  } catch {
    return "black";
  }
}

function writeDog(id: DogId) {
  try {
    window.localStorage.setItem(DOG_KEY, id);
  } catch {
    // Storage is blocked: the choice lasts for this visit.
  }
}

/** Resolves any CSS color the browser knows to its channels. */
function toRgb(color: string): Rgb {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [14, 17, 17];
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

function readPalette(footer: HTMLElement): Palette {
  const style = getComputedStyle(footer);
  // Some themes paint a gradient: build the town from its middle color.
  const stops = style.backgroundImage.match(/(?:rgba?|oklch|color)\([^)]*\)/g);
  return {
    ink: toRgb(style.getPropertyValue("--footer-foreground").trim()),
    paper: toRgb(style.getPropertyValue("--footer-ink").trim()),
    base: toRgb(stops?.[Math.floor(stops.length / 2)] ?? style.backgroundColor),
  };
}

function readHud(world: DogWorld): HudState {
  return {
    mode: world.mode,
    meters: world.meters,
    bones: world.bones,
    best: world.best,
    newBest: world.newBest,
    lives: world.lives,
    charge:
      world.zoom > 0
        ? Math.ceil((world.zoom / ZOOM_SECONDS) * ZOOM_COST)
        : world.charge,
    zooming: world.zoom > 0,
  };
}

/**
 * The footer game. The dog strolls through town on its own until someone
 * presses Play. With reduced motion the town stands still until then.
 */
export function DogTownScene({ dogNames, timezone }: DogTownSceneProps) {
  const bandRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const petRef = useRef<HTMLButtonElement>(null);
  const controls = useRef<Controls | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [dog, setDog] = useState<DogId>("black");
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const band = bandRef.current;
    const canvas = canvasRef.current;
    const footer = band?.closest("footer");
    if (!band || !canvas || !footer) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const world = new DogWorld({ best: readBest() });
    const sound = new DogTownSound();
    const renderer = new DogTownRenderer(canvas, readPalette(footer), {
      reducedMotion,
    });
    setSoundOn(sound.restore());
    const savedDog = readDog();
    renderer.setDog(savedDog);
    setDog(savedDog);

    let shown = "";
    const publish = () => {
      const next = readHud(world);
      const key = JSON.stringify(next);
      if (key === shown) return;
      shown = key;
      setHud(next);
    };

    const flushEvents = () => {
      for (const event of world.drainEvents()) {
        renderer.react(event, world);
        // The strolling dog keeps to itself: only runs and pets make noise.
        if (world.mode !== "roam" || event.type === "pet") sound.play(event.type);
        if (event.type === "over" && event.newBest) writeBest(world.best);
      }
    };

    const syncNight = () => renderer.setNight(isNightIn(timezone));

    const resize = () => {
      const { width, height } = band.getBoundingClientRect();
      renderer.resize(Math.round(width), Math.round(height), window.devicePixelRatio);
      world.setViewWidth(renderer.worldWidth);
      renderer.draw(world);
      petRef.current?.style.setProperty("left", `${world.dogX * renderer.px}px`);
      petRef.current?.style.setProperty("width", `${DOG_WIDTH * renderer.px}px`);
    };

    syncNight();
    resize();
    publish();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(band);

    const paletteObserver = new MutationObserver(() => {
      renderer.setPalette(readPalette(footer));
      renderer.draw(world);
    });
    paletteObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-mode", "data-easter-egg"],
    });

    let lastFrame = performance.now();
    const stopTicker = bindIdleAwareTicker(
      band,
      () => {
        const now = performance.now();
        const dt = Math.min((now - lastFrame) / 1000, 0.05);
        lastFrame = now;
        if (world.mode === "paused") return;
        if (reducedMotion && world.mode === "roam") return;
        world.step(dt);
        flushEvents();
        renderer.animate(world, dt);
        renderer.draw(world);
        publish();
      },
      { rootMargin: "0px" },
    );
    const nightTimer = window.setInterval(syncNight, 60_000);

    /* ─── Actions ──────────────────────────────────────────────────────── */

    const pause = () => {
      world.pause();
      publish();
    };

    const resume = () => {
      world.resume();
      band.focus({ preventScroll: true });
      publish();
    };

    const play = () => {
      if (!world.start()) return;
      renderer.clearEffects();
      flushEvents();
      band.focus({ preventScroll: true });
      const overflow = band.getBoundingClientRect().bottom - window.innerHeight;
      if (overflow > 0) scrollPageTo(window.scrollY + overflow + 8);
      publish();
    };

    const leave = () => {
      world.roam();
      renderer.clearEffects();
      renderer.draw(world);
      publish();
    };

    controls.current = {
      play,
      resume,
      togglePause: () => (world.mode === "paused" ? resume() : pause()),
      toggleSound: () => {
        sound.setEnabled(!sound.enabled);
        setSoundOn(sound.enabled);
        // Hand the space bar back to the game.
        if (world.mode === "play") band.focus({ preventScroll: true });
      },
      chooseDog: (id) => {
        renderer.setDog(id);
        renderer.draw(world);
        setDog(id);
        writeDog(id);
      },
      pet: () => {
        world.pet();
        flushEvents();
      },
    };

    /* ─── Input ────────────────────────────────────────────────────────── */

    let inView = false;
    const viewObserver = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        if (inView) return;
        if (world.mode === "over") leave();
        else pause();
      },
      { threshold: 0.4 },
    );
    viewObserver.observe(band);

    const onKeyDown = (event: KeyboardEvent) => {
      if (!inView || isDestroyEggActive()) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const { code } = event;
      const target = event.target;
      const onControl =
        target instanceof Element && Boolean(target.closest(INTERACTIVE));

      if (PAUSE_KEYS.has(code) && !event.repeat) {
        if (world.mode === "play") pause();
        else if (code === "Escape" && world.mode !== "roam") leave();
        else if (code === "KeyP" && world.mode === "paused") resume();
        return;
      }

      if (world.mode === "play") {
        if (onControl && code === "Space") return;
        if (JUMP_KEYS.has(code)) {
          event.preventDefault();
          if (!event.repeat) world.pressJump();
        } else if (DUCK_KEYS.has(code)) {
          event.preventDefault();
          world.setDuck(true);
        }
        return;
      }

      if (code !== "Space" || onControl) return;
      event.preventDefault();
      if (event.repeat) return;
      if (world.mode === "paused") resume();
      else play();
    };

    const onKeyUp = ({ code }: KeyboardEvent) => {
      if (JUMP_KEYS.has(code)) world.releaseJump();
      if (DUCK_KEYS.has(code)) world.setDuck(false);
    };

    let touch: { id: number; y: number } | null = null;

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || world.mode !== "play") return;
      if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
      touch = { id: event.pointerId, y: event.clientY };
      world.pressJump();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (touch?.id !== event.pointerId) return;
      if (event.clientY - touch.y < SWIPE_DISTANCE) return;
      world.releaseJump();
      world.setDuck(true);
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (touch?.id !== event.pointerId) return;
      touch = null;
      world.releaseJump();
      world.setDuck(false);
    };

    const onHidden = () => {
      if (document.visibilityState === "hidden") pause();
    };

    band.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onHidden);

    return () => {
      controls.current = null;
      stopTicker();
      window.clearInterval(nightTimer);
      resizeObserver.disconnect();
      paletteObserver.disconnect();
      viewObserver.disconnect();
      band.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onHidden);
      sound.dispose();
    };
  }, [timezone]);

  const dogName = dogNames[dog];
  const running = hud.mode === "play" || hud.mode === "paused";

  return (
    <div
      ref={bandRef}
      className={styles.band}
      data-mode={hud.mode}
      role="group"
      aria-label={`${dogName}'s run, a small game`}
      tabIndex={-1}
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

      <RunStatus hud={hud} />
      <RunPanel
        hud={hud}
        dog={dog}
        dogNames={dogNames}
        onChooseDog={(id) => controls.current?.chooseDog(id)}
        onPlay={() => controls.current?.play()}
        onResume={() => controls.current?.resume()}
      />

      <div className={styles.toggles}>
        <IconToggle
          on={soundOn}
          icons={["volume-off", "volume"]}
          label="Game sound"
          pressed={soundOn}
          onClick={() => controls.current?.toggleSound()}
        />
        {running ? (
          <IconToggle
            on={hud.mode === "paused"}
            icons={["pause", "play"]}
            label={hud.mode === "paused" ? "Keep running" : "Pause"}
            onClick={() => controls.current?.togglePause()}
          />
        ) : null}
      </div>

      <button
        ref={petRef}
        type="button"
        className={styles.pet}
        data-cursor="button"
        aria-label={`Pet ${dogName}`}
        hidden={hud.mode !== "roam"}
        onClick={(event) => {
          releaseSpaceBar(event);
          controls.current?.pet();
        }}
      />

      <p className="sr-only" aria-live="polite">
        {hud.mode === "over"
          ? `Run over. ${dogName} ran ${hud.meters} meters.`
          : ""}
      </p>
    </div>
  );
}
