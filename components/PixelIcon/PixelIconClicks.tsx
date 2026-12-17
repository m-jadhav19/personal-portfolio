"use client";

import { useEffect } from "react";

const CLICK_CLASS = "pi-clk";
const CLICK_MS = 700;

/** Plays the click animation on any `.pi-host` that is clicked. Mount once. */
export function PixelIconClicks() {
  useEffect(() => {
    const timers = new WeakMap<Element, number>();

    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const host = target.closest(".pi-host");
      if (!host) return;

      host.classList.remove(CLICK_CLASS);
      // Force a reflow so a second click restarts the animation.
      void (host as HTMLElement).offsetWidth;
      host.classList.add(CLICK_CLASS);

      window.clearTimeout(timers.get(host));
      timers.set(
        host,
        window.setTimeout(() => host.classList.remove(CLICK_CLASS), CLICK_MS),
      );
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
