"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import type { Project } from "@/lib/types";

import { rebootScreen } from "./Crt";
import { EDITOR_THEMES, isThemeId, type EditorThemeId } from "./themes";
import styles from "./Terminal.module.css";

type TerminalProps = {
  projects: Project[];
  email: string;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onReveal: (id: string) => void;
  theme: EditorThemeId;
  onTheme: (theme: EditorThemeId) => void;
  crt: boolean;
  onCrt: (on: boolean) => void;
};

type Entry = { kind: "in" | "out" | "err"; text: string };

const PROMPT = "C:/>";

const HELP = [
  "help              this list",
  "ls                list projects",
  "open <n>          open project n in a new tab",
  "cat <n>           unfold project n in the file",
  "expand | fold     unfold or fold everything",
  "theme [name]      list or switch color themes",
  "crt [on|off]      scanlines and screen glow",
  "reboot            switch the screen off and on",
  "contact           where to reach me",
  "resume            open the résumé",
  "classic           visit the previous site",
  "clear | exit      clear this log or close it",
];

export function Terminal({ projects, email, onExpandAll, onCollapseAll, onReveal, theme, onTheme, crt, onCrt }: TerminalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<Entry[]>([]);
  const [value, setValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  // Open on wide screens only; on phones it starts as a small tab.
  useEffect(() => {
    if (window.matchMedia("(min-width: 900px)").matches) setOpen(true);
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) setOpen(false);
      // "/" focuses the prompt from anywhere, like a search shortcut.
      if (event.key === "/" && document.activeElement?.tagName !== "INPUT") {
        event.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const pick = (arg: string | undefined) => {
    const n = Number(arg);
    if (!arg || !Number.isInteger(n) || n < 1 || n > projects.length) return null;
    return projects[n - 1];
  };

  const run = (raw: string) => {
    const input = raw.trim();
    const [cmd = "", ...rest] = input.split(/\s+/);
    const arg = rest[0];
    const out: Entry[] = [{ kind: "in", text: input }];
    const say = (...lines: string[]) => lines.forEach((text) => out.push({ kind: "out", text }));
    const fail = (text: string) => out.push({ kind: "err", text });

    switch (cmd.toLowerCase()) {
      case "":
        break;
      case "help":
      case "?":
        say(...HELP);
        break;
      case "ls":
      case "projects":
        say(...projects.map((p, i) => `${String(i + 1).padStart(2, "0")}  ${p.title}`));
        break;
      case "open": {
        const project = pick(arg);
        if (!project) fail(`usage: open <1-${projects.length}>`);
        else {
          window.open(project.url, "_blank", "noopener,noreferrer");
          say(`opening ${project.title}…`);
        }
        break;
      }
      case "cat": {
        const project = pick(arg);
        if (!project) fail(`usage: cat <1-${projects.length}>`);
        else {
          onReveal(`project:${project.slug}`);
          say(`unfolded ${project.title}`);
        }
        break;
      }
      case "expand":
        onExpandAll();
        say("everything unfolded");
        break;
      case "fold":
      case "collapse":
        onCollapseAll();
        say("everything folded");
        break;
      case "theme":
      case "themes": {
        const name = arg?.toLowerCase().replace(/[^a-z]/g, "");
        if (!name) {
          say(...EDITOR_THEMES.map((t) => `${t.id === theme ? "●" : "○"} ${t.id.padEnd(10)} ${t.label}`));
        } else if (isThemeId(name)) {
          onTheme(name);
          say(`theme set to ${name}`);
        } else {
          fail(`unknown theme '${arg}'. try: ${EDITOR_THEMES.map((t) => t.id).join(", ")}`);
        }
        break;
      }
      case "synthwave":
        onTheme("synthwave");
        say("🌆 welcome to 1984");
        break;
      case "crt": {
        const next = arg === "on" ? true : arg === "off" ? false : !crt;
        onCrt(next);
        say(`crt ${next ? "on" : "off"}`);
        break;
      }
      case "reboot":
      case "restart":
        rebootScreen();
        say("rebooting…");
        break;
      case "contact":
      case "email":
        say(email, "or scroll to Contact at the bottom");
        break;
      case "resume":
        router.push("/resume");
        say("loading résumé…");
        break;
      case "classic":
        router.push("/classic");
        say("loading the classic site…");
        break;
      case "clear":
      case "cls":
        setLog([]);
        return;
      case "exit":
      case "close":
        setLog((prev) => [...prev, ...out]);
        setOpen(false);
        return;
      case "sudo":
        fail("nice try.");
        break;
      case "whoami":
        say("a visitor with good taste in portfolios");
        break;
      default:
        fail(`'${cmd}' is not a command. try help`);
    }

    setLog((prev) => [...prev, ...out]);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      run(value);
      if (value.trim()) setHistory((prev) => [value, ...prev].slice(0, 30));
      setValue("");
      setCursor(-1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.min(cursor + 1, history.length - 1);
      if (next >= 0) {
        setCursor(next);
        setValue(history[next]);
      }
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = cursor - 1;
      setCursor(Math.max(next, -1));
      setValue(next >= 0 ? history[next] : "");
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className={styles.tab}
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        aria-label="Open terminal"
      >
        {PROMPT}
        <span className={styles.caret} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className={styles.panel} role="region" aria-label="Terminal">
      <div className={styles.head}>
        <span>terminal</span>
        <button type="button" className={styles.close} onClick={() => setOpen(false)} aria-label="Close terminal">
          ×
        </button>
      </div>
      <div className={styles.log} ref={logRef} aria-live="polite">
        <p className={styles.intro}>
          This page is one source file. Click a <b>▶</b> to unfold it, or type <b>help</b> and press{" "}
          <b>ENTER</b>.
        </p>
        {log.map((entry, i) => (
          <p key={i} className={styles[entry.kind]}>
            {entry.kind === "in" ? `${PROMPT} ${entry.text}` : entry.text}
          </p>
        ))}
      </div>
      <label className={styles.prompt} onClick={() => inputRef.current?.focus()}>
        <span aria-hidden="true">{PROMPT}</span>
        <span className={styles.srOnly}>Command</span>
        <input
          ref={inputRef}
          className={styles.input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </label>
    </div>
  );
}
