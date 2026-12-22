import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { EditorHome } from "@/components/Editor";
import { THEME_BOOT_SCRIPT } from "@/components/Editor/themes";
import { portfolio } from "@/content/portfolio";

/** Code typeface: open, evenly spaced letterforms that stay readable at small sizes. */
const editorMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-editor",
  display: "swap",
});

/** Reading typeface for longer passages (project write-ups, about text). */
const editorSans = Geist({
  subsets: ["latin"],
  variable: "--font-prose",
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
      <EditorHome fontClassName={`${editorMono.variable} ${editorSans.variable}`} />
    </>
  );
}
