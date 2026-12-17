"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import {
  createShapeOverlayController,
  registerShapeOverlay,
} from "@/animations/shapeOverlay";
import { readLoaderSeen } from "@/components/Loader/loaderState";

import styles from "./ShapeOverlay.module.css";

export function ShapeOverlay() {
  const pathname = usePathname();
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);

  useLayoutEffect(() => {
    const paths = pathRefs.current.filter(
      (path): path is SVGPathElement => path !== null,
    );

    if (paths.length === 0) return;

    // Home cold load stays covered for the loader wipe. Resume, post-intro,
    // and same-session revisits must start open so we don't paint a stuck
    // cobalt sheet (Loader skips theater when already seen).
    const introComplete =
      document.documentElement.dataset.intro === "complete";
    const startRevealed =
      pathname !== "/" || introComplete || readLoaderSeen();

    const controller = createShapeOverlayController(paths, { startRevealed });
    registerShapeOverlay(controller);

    return () => {
      controller.destroy();
      registerShapeOverlay(null);
    };
    // Intentionally mount-once: pathname is only for the initial start state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <svg
      className={styles.overlay}
      data-shape-overlay
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        ref={(element) => {
          pathRefs.current[0] = element;
        }}
        fill="var(--overlay-layer-primary)"
      />
      <path
        ref={(element) => {
          pathRefs.current[1] = element;
        }}
        fill="var(--overlay-layer-secondary)"
      />
    </svg>
  );
}
