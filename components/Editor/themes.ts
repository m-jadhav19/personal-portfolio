export const EDITOR_THEMES = [
  { id: "midnight", label: "Midnight", swatch: ["#0a0b0d", "#6ea8fe", "#b6ff3b"] },
  { id: "synthwave", label: "Synthwave", swatch: ["#241b2f", "#ff7edb", "#72f1b8"] },
  { id: "dracula", label: "Dracula", swatch: ["#282a36", "#bd93f9", "#50fa7b"] },
  { id: "monokai", label: "Monokai", swatch: ["#272822", "#a6e22e", "#f92672"] },
  { id: "paper", label: "Paper (light)", swatch: ["#fbfaf7", "#0969da", "#8250df"] },
] as const;

export type EditorThemeId = (typeof EDITOR_THEMES)[number]["id"];

export const THEME_STORAGE_KEY = "editor-theme";
export const DEFAULT_THEME: EditorThemeId = "midnight";

export function isThemeId(value: unknown): value is EditorThemeId {
  return EDITOR_THEMES.some((t) => t.id === value);
}

/**
 * Runs before first paint so a saved theme never flashes the default, and so the
 * page stays hidden until the CRT start-up takes over on a first visit.
 * Kept tiny and dependency-free because it is inlined into the HTML.
 */
export const THEME_BOOT_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var ok=${JSON.stringify(EDITOR_THEMES.map((t) => t.id))};d.setAttribute("data-editor-theme",ok.indexOf(t)>-1?t:${JSON.stringify(
  DEFAULT_THEME,
)});}catch(e){}try{if(sessionStorage.getItem("crt-booted")!=="1"&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.setAttribute("data-crt","pending");}}catch(e){}})();`;
