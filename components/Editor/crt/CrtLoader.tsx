"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { CRT_GRID, CRT_SPRITES, type CrtFrame } from "./sprites";
import styles from "./CrtLoader.module.css";

/** Fired on window to replay the loader (the terminal's `boot` command). */
export const CRT_BOOT_EVENT = "crt:boot";
/** Fired on window when the loader has finished and the page is visible. */
export const CRT_DONE_EVENT = "crt:done";

const SESSION_KEY = "crt-booted";
const COLS = 3;
const GAP = 5; // dots between faces
const RUN_MS = 3000; // faces on screen
const ON_MS = 380; // power-on
const OFF_MS = 520; // power-off

const IDLE: CrtFrame[] = ["rest", "rest", "rest", "blink", "lookLeft", "lookRight", "rest"];
const SPECIAL: CrtFrame[] = ["grin", "wink", "surprised", "tongue", "dizzy", "love", "shades"];

const STEPS = [
  "mounting mandar.tsx",
  "loading projects [8]",
  "compiling experience",
  "warming up the phosphor",
  "ready",
];

type Cell = { frame: CrtFrame; until: number; shift: number };

function pick<T>(list: T[]) {
  return list[Math.floor(Math.random() * list.length)];
}

/** Read a colour token from the editor theme, with a fallback. */
function token(name: string, fallback: string) {
  const root = document.querySelector<HTMLElement>("[data-editor-root]");
  const v = root ? getComputedStyle(root).getPropertyValue(name).trim() : "";
  return v || fallback;
}

/** Mix a hex colour toward another, 0..1. Canvas can't parse color-mix() everywhere. */
function mixHex(a: string, b: string, t: number) {
  const parse = (h: string) => {
    const m = h.replace("#", "").match(/^([0-9a-f]{6})$/i);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return a;
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** One phosphor dot: a lit circle split into faint R, G and B stripes, like a CRT mask. */
function makeDot(color: string, size: number, lit: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const r = size * 0.42;
  g.beginPath();
  g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  if (lit && size >= 5) {
    g.save();
    g.clip();
    g.globalCompositeOperation = "multiply";
    const w = size / 3;
    ["#ffb4b4", "#e6ffe6", "#b4c4ff"].forEach((tint, i) => {
      g.fillStyle = tint;
      g.fillRect(i * w, 0, w, size);
    });
    g.globalCompositeOperation = "lighter";
    g.fillStyle = "rgba(255,255,255,0.18)";
    g.beginPath();
    g.arc(size * 0.42, size * 0.4, r * 0.45, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  return c;
}

/**
 * Landing animation: a CRT dot-matrix screen of nine pixel-art Mandars that
 * blink, glance, grin and spin a hypno spiral while the "file" loads, then the
 * tube powers off into the editor. Plays once per session; click or press any
 * key to skip. Skipped entirely for reduced motion.
 */
export function CrtLoader() {
  const [phase, setPhase] = useState<"idle" | "on" | "run" | "off">("idle");
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    cancelAnimationFrame(rafRef.current);
  };

  const finish = useCallback(() => {
    clearTimers();
    setPhase("idle");
    document.documentElement.removeAttribute("data-crt");
    window.dispatchEvent(new Event(CRT_DONE_EVENT));
  }, []);

  const powerOff = useCallback(() => {
    clearTimers();
    setPhase("off");
    timersRef.current.push(window.setTimeout(finish, OFF_MS));
  }, [finish]);

  const start = useCallback(() => {
    clearTimers();
    document.documentElement.setAttribute("data-crt", "on");
    setStep(0);
    setProgress(0);
    setPhase("on");
    timersRef.current.push(window.setTimeout(() => setPhase("run"), ON_MS));
    timersRef.current.push(window.setTimeout(powerOff, ON_MS + RUN_MS));
  }, [powerOff]);

  // First visit this session: play. Replays come from the terminal.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === "1";
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* storage blocked: play every time */
    }
    if (!reduced && !seen) start();
    else window.dispatchEvent(new Event(CRT_DONE_EVENT));

    const replay = () => start();
    window.addEventListener(CRT_BOOT_EVENT, replay);
    return () => {
      window.removeEventListener(CRT_BOOT_EVENT, replay);
      clearTimers();
    };
  }, [start]);

  // Skip on click or key.
  useEffect(() => {
    if (phase !== "on" && phase !== "run") return;
    const skip = () => powerOff();
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, powerOff]);

  // Loading text and progress.
  useEffect(() => {
    if (phase !== "run") return;
    const begin = performance.now();
    const id = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - begin) / (RUN_MS - 250));
      setProgress(Math.round(t * 100));
      setStep(Math.min(STEPS.length - 1, Math.floor(t * STEPS.length)));
    }, 60);
    return () => window.clearInterval(id);
  }, [phase]);

  // Draw the faces.
  useEffect(() => {
    if (phase === "idle") return;
    const canvas = canvasRef.current;
    const glow = glowRef.current;
    if (!canvas || !glow) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const total = COLS * CRT_GRID + (COLS - 1) * GAP;
    const box = Math.min(window.innerWidth * 0.86, window.innerHeight * 0.62, 640);
    const pitch = Math.max(3, Math.floor((box / total) * dpr));
    const size = total * pitch;
    for (const c of [canvas, glow]) {
      c.width = c.height = size;
      c.style.width = c.style.height = `${size / dpr}px`;
    }
    const ctx = canvas.getContext("2d")!;
    const gctx = glow.getContext("2d")!;

    const accent = token("--accent", "#6ea8fe");
    const palette = [
      makeDot("#101016", pitch, false), // 0 off
      makeDot(mixHex(accent, "#0b1a6b", 0.35), pitch, true), // 1 ink
      makeDot("#f6e7cf", pitch, true), // 2 skin
      makeDot(accent, pitch, true), // 3 accent
      makeDot("#ff3355", pitch, true), // 4 red
      makeDot("#ffffff", pitch, true), // 5 hot
    ];

    const begin = performance.now();
    const cells: Cell[] = Array.from({ length: COLS * COLS }, () => ({
      frame: "rest" as CrtFrame,
      until: 0,
      shift: 0,
    }));
    const center = Math.floor((COLS * COLS) / 2);

    const choose = (i: number, t: number): Cell => {
      // Choreography: a spiral in the middle early on, everyone grins near the end.
      if (t > RUN_MS - 700) return { frame: i === center ? "wink" : "grin", until: t + 9999, shift: 0 };
      if (i === center && t > 900 && t < 1700) return { frame: "spiral", until: 1700, shift: 0 };
      const special = Math.random() < 0.28;
      const frame = special ? pick(SPECIAL) : pick(IDLE);
      const hold = frame === "blink" ? 110 : special ? 420 + Math.random() * 300 : 180 + Math.random() * 380;
      return { frame, until: t + hold, shift: Math.random() < 0.08 ? (Math.random() < 0.5 ? -1 : 1) : 0 };
    };

    const draw = (now: number) => {
      const t = now - begin;
      ctx.clearRect(0, 0, size, size);
      for (let i = 0; i < cells.length; i++) {
        if (t >= cells[i].until) cells[i] = choose(i, t);
        const { frame, shift } = cells[i];
        const px = CRT_SPRITES[frame];
        const ox = (i % COLS) * (CRT_GRID + GAP);
        const oy = Math.floor(i / COLS) * (CRT_GRID + GAP);
        // Rolling glitch: a band of rows slides sideways for a frame.
        const band = (Math.floor(t / 40) + i * 7) % 60;
        for (let y = 0; y < CRT_GRID; y++) {
          const rowShift = shift && Math.abs(y - band % CRT_GRID) < 2 ? shift : 0;
          for (let x = 0; x < CRT_GRID; x++) {
            const sx = x - rowShift;
            const v = sx >= 0 && sx < CRT_GRID ? px[y * CRT_GRID + sx] : 0;
            ctx.drawImage(palette[v], (ox + x) * pitch, (oy + y) * pitch);
          }
        }
      }
      gctx.clearRect(0, 0, size, size);
      gctx.filter = `blur(${Math.max(2, pitch * 0.9)}px)`;
      gctx.drawImage(canvas, 0, 0);
      gctx.filter = "none";
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase === "idle"]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === "idle") return null;

  const bar = 20;
  const filled = Math.round((progress / 100) * bar);

  return (
    <div
      className={styles.overlay}
      data-phase={phase}
      role="status"
      aria-label="Loading Mandar's portfolio"
      onClick={powerOff}
    >
      <div className={styles.tube}>
        <div className={styles.screen}>
          <canvas ref={glowRef} className={styles.glow} aria-hidden="true" />
          <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        </div>
        <p className={styles.readout}>
          <span className={styles.prompt}>C:/&gt;</span> {STEPS[step]}
          <span className={styles.cursor} aria-hidden="true" />
        </p>
        <p className={styles.bar} aria-hidden="true">
          [{"█".repeat(filled)}
          <span className={styles.barEmpty}>{"░".repeat(bar - filled)}</span>] {String(progress).padStart(3, " ")}%
        </p>
      </div>
      <button
        type="button"
        className={styles.skip}
        onClick={(e) => {
          e.stopPropagation();
          powerOff();
        }}
      >
        skip ›
      </button>
    </div>
  );
}
