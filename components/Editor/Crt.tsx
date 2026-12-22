"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { CRT_STORAGE_KEY } from "./themes";
import styles from "./Crt.module.css";

const REBOOT_EVENT = "editor:crt-reboot";

/** Reads and writes the CRT switch on <html data-crt>, saved in localStorage. */
export function useCrt() {
  const [on, setOnState] = useState(true);

  useEffect(() => {
    setOnState(document.documentElement.getAttribute("data-crt") !== "off");
  }, []);

  const setOn = useCallback((next: boolean) => {
    document.documentElement.setAttribute("data-crt", next ? "on" : "off");
    try {
      localStorage.setItem(CRT_STORAGE_KEY, next ? "on" : "off");
    } catch {
      /* private mode: the setting still applies for this visit */
    }
    setOnState(next);
  }, []);

  return [on, setOn] as const;
}

/** Switches the screen off and on again, like an old monitor. */
export function rebootScreen() {
  window.dispatchEvent(new Event(REBOOT_EVENT));
}

type CrtScreenProps = {
  /** Changing this plays a short "channel change" over the page. */
  channel: string;
};

/**
 * The glass in front of the page: scanlines, soft edges, a slow refresh band,
 * and the power-on line. Purely decorative and never takes pointer events.
 */
export function CrtScreen({ channel }: CrtScreenProps) {
  const [power, setPower] = useState<"boot" | "off" | "on">("boot");
  const [switching, setSwitching] = useState(0);
  const firstChannel = useRef(channel);

  useEffect(() => {
    const id = window.setTimeout(() => setPower("on"), 900);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (channel === firstChannel.current) return;
    firstChannel.current = channel;
    setSwitching((n) => n + 1);
  }, [channel]);

  useEffect(() => {
    let timer: number | undefined;
    const onReboot = () => {
      window.clearTimeout(timer);
      setPower("off");
      timer = window.setTimeout(() => {
        setPower("boot");
        timer = window.setTimeout(() => setPower("on"), 900);
      }, 1100);
    };
    window.addEventListener(REBOOT_EVENT, onReboot);
    return () => {
      window.removeEventListener(REBOOT_EVENT, onReboot);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className={styles.screen} data-power={power} aria-hidden="true">
      <div className={styles.scanlines} />
      <div className={styles.band} />
      <div className={styles.vignette} />
      {switching > 0 ? <div key={switching} className={styles.channel} /> : null}
      {power !== "on" ? (
        <div className={styles.tube}>
          <div className={`${styles.shutter} ${styles.shutterTop}`} />
          <div className={`${styles.shutter} ${styles.shutterBottom}`} />
          <div className={styles.beam} />
        </div>
      ) : null}
    </div>
  );
}
