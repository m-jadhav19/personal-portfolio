export type ThemeTransitionExitHandlers = {
  onMidpoint: () => void | Promise<void>;
  onComplete: () => void;
  setTheme: () => void;
  playReveal: () => Promise<void>;
  unlockScroll: () => void;
  prefersReducedMotion: boolean;
};

/**
 * Runs the theme-loader exit once. Cleanup invalidates the in-flight run so a
 * Strict Mode remount (effect → cleanup → effect) can start a fresh attempt.
 * A sticky "already handled" flag must NOT survive cleanup — that leaves the
 * loader mounted forever after the first attempt is cancelled.
 */
export function startThemeTransitionExit(handlers: ThemeTransitionExitHandlers) {
  let cancelled = false;

  void (async () => {
    await Promise.resolve(handlers.onMidpoint());
    if (cancelled) return;

    if (handlers.prefersReducedMotion) {
      handlers.unlockScroll();
      handlers.onComplete();
      return;
    }

    handlers.setTheme();
    await handlers.playReveal();
    if (cancelled) return;

    handlers.unlockScroll();
    handlers.onComplete();
  })();

  return () => {
    cancelled = true;
  };
}
