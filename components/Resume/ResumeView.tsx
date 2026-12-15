"use client";

import dynamic from "next/dynamic";

import { ResumeDocument } from "@/components/Resume/ResumeDocument";
import { useResumeMode } from "@/components/Resume/resumeMode";

import styles from "@/app/resume/page.module.css";

const AsciiField = dynamic(
  () =>
    import("@/components/Resume/AsciiField").then((mod) => mod.AsciiField),
  { ssr: false },
);

export function ResumeView() {
  const resumeMode = useResumeMode();
  const mode = resumeMode?.mode ?? "ascii";

  return (
    <main className={styles.resume}>
      {mode === "ascii" ? <AsciiField /> : null}
      <div className={styles.sheet} data-resume-mode={mode}>
        <ResumeDocument />
      </div>
    </main>
  );
}
