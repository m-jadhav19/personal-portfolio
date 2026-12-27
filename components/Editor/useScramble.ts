"use client";

import { useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ<>/{}[]=#*+-_01";

/**
 * Types `text` in left to right, each letter cycling through random glyphs
 * before it settles. Renders the final text straight away for reduced motion.
 */
export function useScramble(text: string, { delay = 250, perChar = 55 } = {}) {
  const [output, setOutput] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOutput(text);
      return;
    }

    let frame = 0;
    const start = performance.now() + delay;

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const settled = Math.floor(elapsed / perChar);
      let next = "";
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === " " || i < settled) next += ch;
        else if (i < settled + 4) next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        else next += "\u00a0";
      }
      setOutput(next);
      if (settled < text.length) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, delay, perChar]);

  return output;
}
