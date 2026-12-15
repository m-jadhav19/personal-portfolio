import type { Metadata } from "next";

import { BlueScreen } from "@/components/NotFound";

export const metadata: Metadata = {
  title: {
    absolute: "404 — Page not found",
  },
  description: "This address is not part of the portfolio. Reboot returns home.",
};

export default function NotFound() {
  return <BlueScreen />;
}
