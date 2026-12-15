"use client";

import Link from "next/link";

import { resumeDocument } from "@/content/resume";

import styles from "./ResumeActions.module.css";

export type ResumeMode = "classic" | "ascii";

type ResumeActionsProps = {
  mode: ResumeMode;
  onModeChange: (mode: ResumeMode) => void;
};

export function ResumeActions({ mode, onModeChange }: ResumeActionsProps) {
  const nextMode: ResumeMode = mode === "ascii" ? "classic" : "ascii";

  return (
    <div className={styles.actions} data-resume-chrome>
      <Link href="/" className={styles.link}>
        <span className={styles.index}>00</span>
        Portfolio
      </Link>
      <div className={styles.group}>
        <button
          type="button"
          className={styles.switch}
          aria-pressed={mode === "ascii"}
          onClick={() => onModeChange(nextMode)}
        >
          {mode === "ascii" ? "Classic resume" : "ASCII resume"}
        </button>
        <a
          href={resumeDocument.pdfPath}
          download="Mandar_Jadhav_Resume.pdf"
          className={styles.button}
        >
          Download
        </a>
        <button
          type="button"
          className={styles.buttonSecondary}
          onClick={() => window.print()}
        >
          Print
        </button>
      </div>
    </div>
  );
}
