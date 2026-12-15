import type { Metadata } from "next";

import { ResumeView } from "@/components/Resume/ResumeView";

export const metadata: Metadata = {
  title: "Resume — Mandar Jadhav",
  description:
    "Frontend developer resume — ShipDelight, Futurism Technologies, React, Vue, Next.js.",
};

export default function ResumePage() {
  return <ResumeView />;
}
