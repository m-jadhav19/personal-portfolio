"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { CRT_GRID, CRT_SPRITES, type CrtFrame } from "./sprites";
import styles from "./CrtLoader.module.css";

/** Fired on window to replay the loader (the terminal's `boot` command). */
export const CRT_BOOT_EVENT = "crt:boot";
/** Fired on window when the loader has finished and the page is visible. */
export const CRT_DONE_EVENT = "crt:done";

const SESSION_KEY = "crt-booted";
const RUN_MS = 2200; // face on screen
const ON_MS = 320; // power-on
const OFF_MS = 460; // power-off

/** One calm, friendly sequence: look around, blink, then grin and wink hello. */
const TIMELINE: [number, CrtFrame][] = [
  [0, "rest"],
  [450, "blink"],
  [560, "rest"],
  [820, "lookRight"],
  [1150, "rest"],
  [1300, "lookLeft"],
  [1560, "rest"],
  [1640, "blink"],
  [1750, "grin"],
  [2000, "wink"],
];

function frameAt(t: number): CrtFrame {
  let frame: CrtFrame = "rest";
  for (const [at, f] of TIMELINE) if (t >= at) frame = f;
  return frame;
}

const STEPS = ["loading mandar.tsx", "loading mandar.tsx", "ready"];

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
 * Landing animation: one small pixel-art Mandar on a CRT dot-matrix screen
 * looks around, blinks and winks hello while the "file" loads, then the tube
 * powers off into the editor. Plays once per session; click or press any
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
    const box = Math.min(window.innerWidth * 0.42, window.innerHeight * 0.3, 200);
    const pitch = Math.max(4, Math.floor((box / CRT_GRID) * dpr));
    const size = CRT_GRID * pitch;
    for (const c of [canvas, glow]) {
      c.width = c.height = size;
      c.style.width = c.style.height = `${size / dpr}px`;
    }
    const ctx = canvas.getContext("2d")!;
    const gctx = glow.getContext("2d")!;

    const accent = token("--accent", "#6ea8fe");
    const palette = [
      makeDot("#0e0e14", pitch, false), // 0 off
      makeDot(mixHex(accent, "#0b1a6b", 0.3), pitch, true), // 1 ink
      makeDot("#f6e7cf", pitch, true), // 2 skin
      makeDot(accent, pitch, true), // 3 accent
      makeDot("#ff6b81", pitch, true), // 4 red
      makeDot("#ffffff", pitch, true), // 5 hot
    ];

    const begin = performance.now();
    let last: CrtFrame | null = null;

    const draw = (now: number) => {
      const frame = frameAt(now - begin);
      if (frame !== last) {
        last = frame;
        const px = CRT_SPRITES[frame];
        ctx.clearRect(0, 0, size, size);
        for (let y = 0; y < CRT_GRID; y++) {
          for (let x = 0; x < CRT_GRID; x++) {
            ctx.drawImage(palette[px[y * CRT_GRID + x]], x * pitch, y * pitch);
          }
        }
        gctx.clearRect(0, 0, size, size);
        gctx.filter = `blur(${Math.max(2, pitch * 0.8)}px)`;
        gctx.drawImage(canvas, 0, 0);
        gctx.filter = "none";
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase === "idle"]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === "idle") return null;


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
          {STEPS[step]}
          <span className={styles.cursor} aria-hidden="true" />
        </p>
        <span className={styles.track} aria-hidden="true">
          <span className={styles.fill} style={{ transform: `scaleX(${progress / 100})` }} />
        </span>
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
