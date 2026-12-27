"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";

import styles from "./BlueScreen.module.css";

const GLYPHS = "█▓▒░#*+/\\";

function glitchLine(text: string, tick: number, salt: number) {
  const chars = text.split("");
  const index = Math.abs((tick * 17 + salt * 13) % chars.length);
  const current = chars[index];
  if (!current || current === " ") return text;
  chars[index] = GLYPHS[(tick + salt) % GLYPHS.length] ?? current;
  return chars.join("");
}

function CorruptLine({ text, salt, hot = false }: { text: string; salt: number; hot?: boolean }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;

    const interval = window.setInterval(() => {
      setTick((value) => value + 1);
    }, hot ? 140 : 320);

    return () => window.clearInterval(interval);
  }, [hot]);

  const corrupt = hot ? tick % 2 === 0 : tick % 8 === 0;
  return <span className={styles.logLine}>{corrupt ? glitchLine(text, tick, salt) : text}</span>;
}

export function BlueScreen() {
  const router = useRouter();
  const pathname = usePathname() || "/unknown";
  const [dare, setDare] = useState(false);
  // The 404 page is prerendered without an address, so show the path once mounted.
  const [mounted, setMounted] = useState(false);
  const resource = pathname.length > 42 ? `${pathname.slice(0, 40)}…` : pathname;

  useEffect(() => setMounted(true), []);

  const reboot = useCallback(() => {
    router.push("/");
  }, [router]);

  const retry = useCallback(() => {
    try {
      const referrer = document.referrer;
      if (referrer && new URL(referrer).origin === window.location.origin) {
        router.back();
        return;
      }
    } catch {
      // A broken referrer still has a way home.
    }

    router.push("/");
  }, [router]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("bsod-lock");
    return () => root.classList.remove("bsod-lock");
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDare(true);
        return;
      }

      if (event.key !== "Enter") return;

      const action = (event.target as HTMLElement | null)?.dataset.action;
      if (action === "retry" || action === "home") return;

      event.preventDefault();
      reboot();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reboot]);

  return (
    <main className={dare ? `${styles.screen} ${styles.dare}` : styles.screen}>
      <header className={styles.meta}>
        <p className={styles.eyebrow}>
          <span className={styles.index}>00</span>
          Page not found
        </p>
        <p className={styles.status}>
          Route locked
        </p>
      </header>

      <div className={styles.stage}>
        <h1 className={styles.display}>404</h1>
        <p className={styles.path}>{mounted ? resource : "\u00a0"}</p>
        <p className={styles.lede}>
          This address was never built. The portfolio stays on one page.
        </p>
      </div>

      <div className={styles.lower}>
        <section className={styles.log} aria-label="System trace">
          <p className={styles.logLabel}>Trace</p>
          <span className={styles.logLine}>0001 Load /home</span>
          <span className={styles.logLine}>0002 Run /projects</span>
          <span className={styles.logLine}>0003 Run /about</span>
          <span className={styles.logLine}>0004 Run /lab</span>
          <span className={styles.logLine}>0005 Exit</span>
        </section>

        <section className={styles.log} aria-label="Memory dump">
          <p className={styles.logLabel}>Dump</p>
          <CorruptLine salt={4} hot={dare} text="The system remembers home, not this address." />
          <CorruptLine salt={8} hot={dare} text="No deletion recorded. The path was refused." />
          <span className={styles.logLine}>
            {dare
              ? "Esc received. The missing page stares back."
              : "Enter reboots. Esc if you dare."}
          </span>
        </section>

        <div className={styles.actions}>
          <Link className={styles.command} data-action="home" href="/">
            Go home
          </Link>
          <button
            type="button"
            className={styles.command}
            data-action="retry"
            onClick={retry}
          >
            Try again
          </button>
          <button type="button" className={styles.command} onClick={reboot}>
            Press enter to reboot
          </button>
        </div>
      </div>
    </main>
  );
}
