import { playPageTransition } from "@/animations/shapeOverlay";

function waitForPath(pathname: string, timeoutMs = 2500) {
  return new Promise<void>((resolve) => {
    if (window.location.pathname === pathname) {
      resolve();
      return;
    }

    const started = performance.now();
    const tick = () => {
      if (
        window.location.pathname === pathname ||
        performance.now() - started > timeoutMs
      ) {
        resolve();
        return;
      }
      window.requestAnimationFrame(tick);
    };

    window.requestAnimationFrame(tick);
  });
}

/** Cover → navigate → reveal, matching the back-to-top shape transition. */
export async function transitionViaOverlay(
  href: string,
  push: (href: string) => void,
) {
  const url = new URL(href, window.location.origin);
  const hash = url.hash.replace(/^#/, "");

  await playPageTransition(async () => {
    push(url.pathname + url.search);
    await waitForPath(url.pathname);
    window.scrollTo(0, 0);

    if (hash && hash !== "top") {
      if (hash === "projects") {
        window.dispatchEvent(new Event("projects:navigate"));
      }
      const target = document.getElementById(hash);
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo(0, Math.max(0, top));
      }
    }
  });
}
