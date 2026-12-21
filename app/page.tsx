import type { Metadata } from "next";
import { JetBrains_Mono, Victor_Mono } from "next/font/google";

import { EditorHome } from "@/components/Editor";
import { THEME_BOOT_SCRIPT } from "@/components/Editor/themes";
import { portfolio } from "@/content/portfolio";

/** Editor redesign typeface — every glyph on the home page uses it. */
const editorMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "600", "800"],
  style: ["normal", "italic"],
  variable: "--font-editor",
  display: "swap",
});

/** Cursive italic used only for comments, Operator-style. */
const commentItalic = Victor_Mono({
  subsets: ["latin"],
  weight: ["400"],
  style: ["italic"],
  variable: "--font-comment",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${portfolio.headerTaglineTwo} — ${portfolio.headerTaglineThree}`,
  description: portfolio.aboutCopy,
};

export default function HomePage() {
  return (
    <>
      {/* Applies a saved color theme before first paint. */}
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      <EditorHome fontClassName={`${editorMono.variable} ${commentItalic.variable}`} />
    </>
  );
}
