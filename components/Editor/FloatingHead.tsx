"use client";

import { useEffect, useRef, useState } from "react";

import {
  PORTRAIT_BOXES as BOX,
  MOUTH_REST,
  PORTRAIT_COLORS as COLOR,
  PORTRAIT_PATHS as PATH,
  mouthPath,
} from "@/components/Hero/portrait/portraitPaths";

import { CRT_DONE_EVENT } from "./crt/CrtLoader";
import styles from "./FloatingHead.module.css";

const LINES = [
  "// hi, I'm Mandar 👋",
  "// press / and type help",
  "// drag me anywhere you like",
  "// hover a project for a peek",
  "// yes, I'm open to work",
  "// this whole page is one file",
];

const MOUTH_TALK = { smile: 1, open: 0.9, width: 0.9, round: 0.2, tilt: 0 };

/** Crop around head and brackets, in the portrait's 445×430 space. */
const VIEW = "30 70 390 300";

const MARK_EM = 115;
function bracket(d: string) {
  const near = `translate(${(0.05 * MARK_EM).toFixed(2)} ${(-0.06 * MARK_EM).toFixed(2)})`;
  const far = `translate(${(0.1 * MARK_EM).toFixed(2)} ${(-0.12 * MARK_EM).toFixed(2)})`;
  return (
    <>
      <path d={d} fill="var(--accent)" fillOpacity={0.35} transform={far} />
      <path d={d} fill="var(--accent)" transform={near} />
      <path d={d} fill="#f4f4f0" />
    </>
  );
}

type Drag = { id: number; startX: number; startY: number; baseX: number; baseY: number; moved: boolean };

/**
 * Mandar's portrait as a draggable floating head. The eyes follow the pointer,
 * it blinks now and then, and a click makes it say something.
 */
export function FloatingHead() {
  const rootRef = useRef<HTMLButtonElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [line, setLine] = useState<number | null>(null);
  const [blink, setBlink] = useState(false);
  const [dragging, setDragging] = useState(false);
  const nextLine = useRef(0);

  // Eyes follow the pointer.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const el = rootRef.current;
      const eyes = svgRef.current;
      if (!el || !eyes) return;
      const r = el.getBoundingClientRect();
      const dx = event.clientX - (r.left + r.width * 0.53);
      const dy = event.clientY - (r.top + r.height * 0.55);
      const len = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, len / 300);
      eyes.style.setProperty("--ex", `${((dx / len) * 6 * reach).toFixed(2)}px`);
      eyes.style.setProperty("--ey", `${((dy / len) * 4 * reach).toFixed(2)}px`);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Blink every few seconds.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 140);
        schedule();
      }, 2600 + Math.random() * 3200);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  // Say hello once, shortly after load (or after the CRT start-up finishes).
  useEffect(() => {
    let hello = 0;
    const greet = () => {
      hello = window.setTimeout(() => {
        setLine(0);
        nextLine.current = 1;
      }, 700);
    };
    if (document.documentElement.getAttribute("data-crt") === "on") {
      window.addEventListener(CRT_DONE_EVENT, greet, { once: true });
    } else {
      greet();
    }
    return () => {
      window.clearTimeout(hello);
      window.removeEventListener(CRT_DONE_EVENT, greet);
    };
  }, []);

  useEffect(() => {
    if (line === null) return;
    const t = window.setTimeout(() => setLine(null), 3600);
    return () => window.clearTimeout(t);
  }, [line]);

  const talk = () => {
    setLine(nextLine.current);
    nextLine.current = (nextLine.current + 1) % LINES.length;
  };

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: offset.x,
      baseY: offset.y,
      moved: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const el = rootRef.current;
    if (!drag || drag.id !== event.pointerId || !el) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      el.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    setOffset({ x: drag.baseX + dx, y: drag.baseY + dy });
  };

  const onPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.moved) {
      rootRef.current?.releasePointerCapture(event.pointerId);
      setDragging(false);
      // Keep at least part of the head on screen.
      const r = rootRef.current?.getBoundingClientRect();
      if (r) {
        const pad = 40;
        let { x, y } = { x: drag.baseX + event.clientX - drag.startX, y: drag.baseY + event.clientY - drag.startY };
        if (r.right < pad) x += pad - r.right;
        if (r.left > window.innerWidth - pad) x -= r.left - (window.innerWidth - pad);
        if (r.bottom < pad + 40) y += pad + 40 - r.bottom;
        if (r.top > window.innerHeight - pad) y -= r.top - (window.innerHeight - pad);
        setOffset({ x, y });
      }
    }
  };

  const onClick = () => {
    if (dragging) return;
    talk();
  };

  const talking = line !== null;

  return (
    <button
      ref={rootRef}
      type="button"
      className={styles.head}
      data-dragging={dragging}
      style={{ translate: `${offset.x}px ${offset.y}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClick}
      aria-label="Mandar's floating head. Click it to say hi."
    >
      <span className={styles.bob}>
        <svg ref={svgRef} viewBox={VIEW} className={styles.svg} aria-hidden="true">
          <g className={styles.bracketL}>{bracket(PATH.bracketL)}</g>
          <g className={styles.bracketR}>{bracket(PATH.bracketR)}</g>

          <path d={PATH.base} fill={COLOR.cream} />
          <path d={PATH.ear} fill={COLOR.cream} />
          <path d={PATH.hair} fill={COLOR.ink} />
          <path d={PATH.brows} fill={COLOR.ink} className={talking ? styles.browsUp : undefined} />
          <path d={PATH.beard} fill={COLOR.ink} />
          <path d={PATH.mouth} fill={COLOR.cream} />
          <path
            d={mouthPath(talking ? MOUTH_TALK : MOUTH_REST)}
            fill={COLOR.ink}
            stroke={COLOR.ink}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path d={PATH.glasses} fill={COLOR.ink} />
          <path d={PATH.lensL} fill={COLOR.cream} />
          <path d={PATH.lensR} fill={COLOR.cream} />
          <clipPath id="fh-lens-l">
            <path d={PATH.lensL} />
          </clipPath>
          <clipPath id="fh-lens-r">
            <path d={PATH.lensR} />
          </clipPath>
          <g clipPath="url(#fh-lens-l)">
            <path className={styles.pupil} d={PATH.pupilL} fill={COLOR.ink} />
          </g>
          <g clipPath="url(#fh-lens-r)">
            <path className={styles.pupil} d={PATH.pupilR} fill={COLOR.ink} />
          </g>
          {blink ? (
            <>
              <rect x={BOX.lensL.x - 2} y={BOX.lensL.y - 2} width={BOX.lensL.w + 4} height={BOX.lensL.h + 4} fill={COLOR.ink} />
              <rect x={BOX.lensR.x - 2} y={BOX.lensR.y - 2} width={BOX.lensR.w + 4} height={BOX.lensR.h + 4} fill={COLOR.ink} />
            </>
          ) : null}
          <rect
            x={BOX.lensL.cx - 5}
            y={BOX.lensL.y - 4}
            width={8}
            height={BOX.lensL.h + 8}
            fill="var(--accent)"
            opacity={0.35}
            transform={`rotate(20 ${BOX.lensL.cx} ${BOX.lensL.cy})`}
            clipPath="url(#fh-lens-l)"
          />
          <rect
            x={BOX.lensR.cx - 5}
            y={BOX.lensR.y - 4}
            width={8}
            height={BOX.lensR.h + 8}
            fill="var(--accent)"
            opacity={0.35}
            transform={`rotate(20 ${BOX.lensR.cx} ${BOX.lensR.cy})`}
            clipPath="url(#fh-lens-r)"
          />
        </svg>
      </span>
      <span className={styles.bubble} data-visible={talking} aria-live="polite">
        {talking ? LINES[line] : ""}
      </span>
    </button>
  );
}
