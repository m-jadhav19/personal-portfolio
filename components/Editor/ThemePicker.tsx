"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  DEFAULT_THEME,
  EDITOR_THEMES,
  THEME_STORAGE_KEY,
  isThemeId,
  type EditorThemeId,
} from "./themes";
import styles from "./ThemePicker.module.css";

/** Reads and writes the editor theme on <html data-editor-theme>, saved in localStorage. */
export function useEditorTheme() {
  const [theme, setThemeState] = useState<EditorThemeId>(DEFAULT_THEME);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-editor-theme");
    if (isThemeId(current)) setThemeState(current);
    else document.documentElement.setAttribute("data-editor-theme", DEFAULT_THEME);
  }, []);

  const setTheme = useCallback((next: EditorThemeId) => {
    document.documentElement.setAttribute("data-editor-theme", next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* private mode: the theme still applies for this visit */
    }
    setThemeState(next);
  }, []);

  return [theme, setTheme] as const;
}

type ThemePickerProps = {
  theme: EditorThemeId;
  onChange: (theme: EditorThemeId) => void;
};

/** A small "Color Theme" quick pick, like the one in VS Code. */
export function ThemePicker({ theme, onChange }: ThemePickerProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const current = EDITOR_THEMES.find((t) => t.id === theme) ?? EDITOR_THEMES[0];

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, EDITOR_THEMES.findIndex((t) => t.id === theme)));
    requestAnimationFrame(() => listRef.current?.focus());
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open, theme]);

  const choose = (id: EditorThemeId) => {
    onChange(id);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = (active + 1) % EDITOR_THEMES.length;
      setActive(next);
      onChange(EDITOR_THEMES[next].id); // live preview, like VS Code
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = (active - 1 + EDITOR_THEMES.length) % EDITOR_THEMES.length;
      setActive(next);
      onChange(EDITOR_THEMES[next].id);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(EDITOR_THEMES[active].id);
    }
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Swatch colors={current.swatch} />
        <span className={styles.triggerLabel}>{current.label.replace(" (light)", "")}</span>
        <span aria-hidden="true" className={styles.chev}>
          ▾
        </span>
      </button>
      {open ? (
        <div className={styles.menu}>
          <p className={styles.title}>Color Theme</p>
          <ul
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            aria-label="Color theme"
            aria-activedescendant={`theme-${EDITOR_THEMES[active].id}`}
            className={styles.list}
            onKeyDown={onKeyDown}
          >
            {EDITOR_THEMES.map((t, i) => (
              <li
                key={t.id}
                id={`theme-${t.id}`}
                role="option"
                aria-selected={t.id === theme}
                data-active={i === active}
                className={styles.option}
                onPointerEnter={() => setActive(i)}
                onClick={() => choose(t.id)}
              >
                <Swatch colors={t.swatch} />
                <span>{t.label}</span>
                {t.id === theme ? <span className={styles.check}>✓</span> : null}
              </li>
            ))}
          </ul>
          <p className={styles.hint}>↑↓ to preview · Enter to keep</p>
        </div>
      ) : null}
    </div>
  );
}

function Swatch({ colors }: { colors: readonly string[] }) {
  return (
    <span className={styles.swatch} aria-hidden="true">
      {colors.map((c) => (
        <span key={c} style={{ background: c }} />
      ))}
    </span>
  );
}
