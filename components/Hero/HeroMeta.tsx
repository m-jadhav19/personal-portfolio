"use client";

import { useEffect, useRef, useState } from "react";

import { gsap } from "gsap";

import { HERO_COMPLETE_EVENT } from "@/animations/hero";
import { portfolio } from "@/content/portfolio";
import { DURATION, EASE_CSS } from "@/lib/motion";

import styles from "./HeroMeta.module.css";

function formatLocalTime(date: Date, timeZone: string) {
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
  });
}

export function HeroMeta() {
  const [time, setTime] = useState("");
  const metaRef = useRef<HTMLDListElement>(null);
  const timeZone = portfolio.contact.timezone;

  useEffect(() => {
    const update = () => setTime(formatLocalTime(new Date(), timeZone));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [timeZone]);

  useEffect(() => {
    const meta = metaRef.current;
    if (!meta) return;

    const reveal = () => {
      gsap.fromTo(
        meta,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: DURATION.fast, ease: EASE_CSS },
      );
    };

    if (document.documentElement.dataset.hero === "complete") {
      reveal();
      return;
    }

    window.addEventListener(HERO_COMPLETE_EVENT, reveal, { once: true });
    return () => window.removeEventListener(HERO_COMPLETE_EVENT, reveal);
  }, []);

  return (
    <dl ref={metaRef} className={styles.meta} data-intro="meta-item">
      <div className={styles.cell}>
        <dt className={styles.label}>Based in</dt>
        <dd className={styles.value}>{portfolio.hero.location}</dd>
      </div>

      <div className={styles.cell}>
        <dt className={styles.label}>Local time</dt>
        <dd className={styles.value}>
          <span suppressHydrationWarning>{time || "\u00a0"}</span>
        </dd>
      </div>

      {portfolio.hero.availability ? (
        <div className={styles.cell}>
          <dt className={styles.label}>Status</dt>
          <dd className={styles.value}>Open to work</dd>
        </div>
      ) : null}

      <div className={`${styles.cell} ${styles.stackCell}`}>
        <dt className={styles.label}>Stack</dt>
        <dd className={styles.stack}>{portfolio.heroStack.join(" · ")}</dd>
      </div>
    </dl>
  );
}
