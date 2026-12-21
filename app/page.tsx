import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";

import { EditorHome } from "@/components/Editor";
import { portfolio } from "@/content/portfolio";

/** Editor redesign typeface — every glyph on the home page uses it. */
const editorMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-editor",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${portfolio.headerTaglineTwo} — ${portfolio.headerTaglineThree}`,
  description: portfolio.aboutCopy,
};

export default function HomePage() {
  return <EditorHome fontClassName={editorMono.variable} />;
}
