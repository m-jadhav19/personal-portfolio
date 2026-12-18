"use client";

import { useEffect, useRef } from "react";

import { getRenderPixelRatio, isDocumentVisible } from "@/lib/animationPerf";

import styles from "./AsciiField.module.css";

const RAMP = " .:-;=*#";
const FALLBACK_INK = "#e8e0cb";
const SCATTER = "#2457ff";
const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
/** The field drifts slowly, so it doesn't need the display's full refresh rate. */
const FIELD_FRAME_MS = 1000 / 30;
/** exp(-12) is ~6e-6: too small to ever change which glyph a cell shows. */
const MAX_FALLOFF = 12;

type Blob = {
  fx: number;
  fy: number;
  r: number;
  sp: number;
  ph: number;
  x: number;
  y: number;
  ix: number;
  iy: number;
};

type Particle = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  t0: number;
  life: number;
  fl: number;
  soft: number;
  seed: number;
  fin: string;
};

const BLOB_SEEDS: Array<[number, number, number]> = [
  [0.05, 0.1, 0.2],
  [0.17, 0.24, 0.14],
  [0, 0.36, 0.13],
  [0.2, 0.04, 0.11],
  [0.95, 0.9, 0.2],
  [0.83, 0.76, 0.14],
  [1, 0.64, 0.13],
  [0.8, 0.98, 0.11],
];

export function AsciiField() {
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    const fx = fxRef.current;
    if (!field || !fx) return;

    const fieldCtx = field.getContext("2d", { alpha: true });
    const fxCtx = fx.getContext("2d", { alpha: true });
    if (!fieldCtx || !fxCtx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blobs: Blob[] = BLOB_SEEDS.map((seed, index) => ({
      fx: seed[0],
      fy: seed[1],
      r: seed[2],
      sp: 0.28 + (((index * 37) % 10) / 10) * 0.32,
      ph: index * 1.9,
      x: 0,
      y: 0,
      ix: 1,
      iy: 1,
    }));
    const parts: Particle[] = [];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let fontSize = 13;
    let cellW = 8;
    let cellH = 17;
    let columns = 0;
    let rows = 0;
    let dither = new Float32Array(0);
    /** Glyph index currently painted in each cell, so only changes are redrawn. */
    let painted = new Uint8Array(0);
    let warpY = new Float64Array(0);
    /** Cell edges in whole device pixels, so clearing a cell leaves no fringe. */
    let edgeX = new Int32Array(0);
    let edgeY = new Int32Array(0);
    let tileW = 1;
    let lastFieldMs = 0;
    let fxDirty = false;
    const atlas = document.createElement("canvas");
    let frameId = 0;
    let resizeId = 0;
    let cancelled = false;
    let ink = FALLBACK_INK;

    const applyDrawState = () => {
      // The field is blitted in device pixels; only the fx layer draws text live.
      fieldCtx.setTransform(1, 0, 0, 1, 0, 0);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fxCtx.font = `${fontSize}px ${FONT}`;
      fxCtx.textBaseline = "middle";
      fxCtx.fillStyle = SCATTER;
    };

    /** Renders each ramp glyph once, side by side, for cheap blitting. */
    const buildAtlas = () => {
      tileW = Math.ceil(cellW * dpr) + 1;
      atlas.width = tileW * RAMP.length;
      atlas.height = Math.ceil(cellH * dpr) + 1;
      const atlasCtx = atlas.getContext("2d");
      if (!atlasCtx) return;

      atlasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      atlasCtx.font = `${fontSize}px ${FONT}`;
      atlasCtx.textBaseline = "middle";
      atlasCtx.fillStyle = ink;
      for (let index = 1; index < RAMP.length; index += 1) {
        atlasCtx.fillText(
          RAMP[index] ?? " ",
          (index * tileW) / dpr,
          cellH / 2,
        );
      }
    };

    const readInk = () => {
      const host =
        document.querySelector("main") ?? document.documentElement;
      const fromMain = getComputedStyle(host)
        .getPropertyValue("--resume-ink")
        .trim();
      ink = fromMain || FALLBACK_INK;
    };

    const resize = () => {
      readInk();
      dpr = getRenderPixelRatio(2);
      width = window.innerWidth;
      height = window.innerHeight;
      fontSize =
        width < 600 ? 7 : Math.min(10, Math.max(7, Math.round(width / 180)));

      for (const canvas of [field, fx]) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      applyDrawState();
      cellW = fxCtx.measureText("#").width;
      cellH = Math.round(fontSize * 1.3);
      columns = Math.ceil(width / cellW);
      rows = Math.ceil(height / cellH);
      dither = new Float32Array(columns * rows);

      for (let index = 0; index < dither.length; index += 1) {
        const hashed = Math.sin(index * 12.9898) * 43758.5453;
        dither[index] = hashed - Math.floor(hashed) - 0.5;
      }

      painted = new Uint8Array(columns * rows);
      warpY = new Float64Array(columns);
      edgeX = Int32Array.from({ length: columns + 1 }, (_, column) =>
        Math.round(column * cellW * dpr),
      );
      edgeY = Int32Array.from({ length: rows + 1 }, (_, row) =>
        Math.round(row * cellH * dpr),
      );
      buildAtlas();

      // Resizing wipes the canvas, so repaint now rather than flash empty.
      lastFieldMs = performance.now();
      drawField(lastFieldMs);
    };

    const scheduleResize = () => {
      if (resizeId) return;
      resizeId = window.requestAnimationFrame(() => {
        resizeId = 0;
        if (!cancelled) resize();
      });
    };

    const burst = (x: number, y: number, time: number) => {
      const count = reduce ? 14 : 28;
      const maxRadius = Math.min(260, Math.min(width, height) * 0.28);

      for (let index = 0; index < count; index += 1) {
        const angle = Math.random() * 6.283;
        const distance = Math.pow(Math.random(), 1.05) * maxRadius + 18;
        parts.push({
          x,
          y,
          tx: x + Math.cos(angle) * distance,
          ty: y + Math.sin(angle) * distance * 0.85,
          t0: time + Math.random() * 0.08,
          life: 0.95 + Math.random() * 0.7,
          fl: 0.1,
          soft: 0.62,
          seed: Math.random() * 1000,
          fin: RAMP[1 + Math.floor(Math.random() * (RAMP.length - 1))] ?? ".",
        });
      }

      if (parts.length > 280) parts.splice(0, parts.length - 280);
    };

    const onDown = (event: PointerEvent) => {
      burst(event.clientX, event.clientY, performance.now() / 1000);
    };

    const scheduleFrame = () => {
      if (cancelled || frameId) return;
      frameId = window.requestAnimationFrame(frame);
    };

    const paintCell = (
      index: number,
      column: number,
      row: number,
      glyph: number,
    ) => {
      if (painted[index] === glyph) return;
      const left = edgeX[column] ?? 0;
      const top = edgeY[row] ?? 0;
      const cellWidth = (edgeX[column + 1] ?? left) - left;
      const cellHeight = (edgeY[row + 1] ?? top) - top;

      if (painted[index]) fieldCtx.clearRect(left, top, cellWidth, cellHeight);
      painted[index] = glyph;
      if (!glyph) return;
      fieldCtx.drawImage(
        atlas,
        glyph * tileW,
        0,
        cellWidth,
        cellHeight,
        left,
        top,
        cellWidth,
        cellHeight,
      );
    };

    const drawField = (ms: number) => {
      const time = (ms / 1000) * (reduce ? 0.1 : 0.32);

      const ratio = Math.min(1, width / height + 0.3);
      for (const blob of blobs) {
        blob.x = (width / height) * blob.fx;
        blob.y = blob.fy;
        const radiusX =
          blob.r * ratio * (1 + 0.24 * Math.sin(time * blob.sp + blob.ph));
        const radiusY =
          blob.r *
          ratio *
          (1 + 0.24 * Math.sin(time * blob.sp * 1.37 + blob.ph + 2));
        blob.ix = 1 / (radiusX * radiusX);
        blob.iy = 1 / (radiusY * radiusY);
      }

      // Each warp depends on one axis only, so compute it per row / per column.
      for (let column = 0; column < columns; column += 1) {
        const x = ((column + 0.5) * cellW) / height;
        warpY[column] =
          0.045 * Math.cos(x * 7 + time * 0.45) +
          0.02 * Math.cos(x * 15 + time * 0.3);
      }

      for (let row = 0; row < rows; row += 1) {
        const y = ((row + 0.5) * cellH) / height;
        const warpX =
          0.045 * Math.sin(y * 7 + time * 0.55) +
          0.02 * Math.sin(y * 16 - time * 0.35);

        for (let column = 0; column < columns; column += 1) {
          const index = row * columns + column;
          const wx = ((column + 0.5) * cellW) / height + warpX;
          const wy = y + (warpY[column] ?? 0);
          let fieldValue = 0;

          for (const blob of blobs) {
            const dx = wx - blob.x;
            const dy = wy - blob.y;
            const falloff = dx * dx * blob.ix + dy * dy * blob.iy;
            if (falloff < MAX_FALLOFF) fieldValue += Math.exp(-falloff);
          }

          // Below the threshold the cell is always blank.
          if (fieldValue <= 0.32) {
            paintCell(index, column, row, 0);
            continue;
          }

          let value = (fieldValue - 0.32) / 0.55;
          if (value > 1) value = 1;
          value *=
            0.72 +
            0.28 *
              Math.sin(
                (wx * 1.0 + wy * 0.7) * 20 - time * 0.9 + fieldValue * 3,
              );
          value += (dither[index] ?? 0) * 0.1;

          let cell = Math.floor(value * (RAMP.length - 1) + 0.5);
          if (cell < 0) cell = 0;
          if (cell > RAMP.length - 1) cell = RAMP.length - 1;
          paintCell(index, column, row, cell);
        }
      }
    };

    const drawParticles = (now: number) => {
      if (!parts.length && !fxDirty) return;
      fxCtx.clearRect(0, 0, width, height);

      if (parts.length) {
        fxCtx.fillStyle = SCATTER;

        for (let index = parts.length - 1; index >= 0; index -= 1) {
          const particle = parts[index];
          if (!particle) continue;
          const age = now - particle.t0;

          if (age > particle.life) {
            parts.splice(index, 1);
            continue;
          }
          if (age < 0) continue;

          let ease = Math.min(1, age / 1.1);
          ease = 1 - (1 - ease) ** 3;
          const gridX =
            Math.round(
              (particle.x + (particle.tx - particle.x) * ease) / cellW,
            ) * cellW;
          const gridY =
            (Math.round(
              (particle.y + (particle.ty - particle.y) * ease) / cellH - 0.5,
            ) +
              0.5) *
            cellH;
          const progress = age / particle.life;
          const fade = progress > 0.45 ? 1 - (progress - 0.45) / 0.55 : 1;
          fxCtx.globalAlpha = Math.max(0, fade * particle.soft);
          const flickering =
            age < particle.fl
              ? RAMP[
                  1 +
                    ((Math.floor(age * 10) * 3 + Math.floor(particle.seed)) %
                      (RAMP.length - 1))
                ]
              : particle.fin;
          fxCtx.fillText(flickering ?? particle.fin, gridX, gridY);
        }

        fxCtx.globalAlpha = 1;
      }

      fxDirty = parts.length > 0;
    };

    const frame = (ms: number) => {
      frameId = 0;
      if (cancelled || !isDocumentVisible()) return;

      const elapsed = ms - lastFieldMs;
      if (elapsed >= FIELD_FRAME_MS) {
        // Carry the remainder so the rate holds on any refresh rate.
        lastFieldMs = ms - (elapsed % FIELD_FRAME_MS);
        drawField(ms);
      }
      drawParticles(ms / 1000);

      scheduleFrame();
    };

    const onVisibility = () => {
      if (isDocumentVisible()) scheduleFrame();
    };

    resize();
    window.addEventListener("resize", scheduleResize);
    window.addEventListener("pointerdown", onDown);
    document.addEventListener("visibilitychange", onVisibility);
    scheduleFrame();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
      window.cancelAnimationFrame(resizeId);
      window.removeEventListener("resize", scheduleResize);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <>
      <canvas ref={fieldRef} className={styles.field} aria-hidden="true" />
      <canvas ref={fxRef} className={styles.fx} aria-hidden="true" />
    </>
  );
}
