"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { portfolio } from "@/content/portfolio";
import { resumeDocument } from "@/content/resume";

import { Line, Tag, Str, Key, Comment, Punct, Fold, Gap } from "./parts";
import { FloatingHead } from "./FloatingHead";
import { Terminal } from "./Terminal";
import { ThemePicker, useEditorTheme } from "./ThemePicker";
import { EDITOR_THEMES } from "./themes";
import { useScramble } from "./useScramble";
import { useLocalTime } from "./useLocalTime";
import styles from "./EditorHome.module.css";

type EditorHomeProps = {
  /** next/font variable class that provides `--font-editor`. */
  fontClassName?: string;
};

const SECTION_IDS = ["projects", "work", "experience", "stack", "about", "contact"] as const;

/** Sections that start unfolded. About starts folded, so the page reads as a list first. */
const DEFAULT_OPEN = new Set<string>(["projects", "work", "experience", "stack", "contact"]);

const prettyUrl = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

const shortDates = (dates: string) =>
  dates
    .replace(/January/g, "Jan")
    .replace(/August/g, "Aug")
    .replace(/May/g, "May")
    .replace(/Present/g, "now");

export function EditorHome({ fontClassName }: EditorHomeProps) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(DEFAULT_OPEN));
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const name = useScramble(portfolio.headerTaglineTwo);
  const time = useLocalTime(portfolio.contact.timezone);

  const [theme, setTheme] = useEditorTheme();
  const [section, setSection] = useState("hero");
  const [progress, setProgress] = useState(0);

  // Status bar: which block is in view, and how far down the file we are.
  useEffect(() => {
    const ids = ["projects", "experience", "stack", "about", "contact"];
    const onScroll = () => {
      const line = window.innerHeight * 0.2;
      let current = "hero";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < line) current = id;
      }
      setSection(current);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.round((window.scrollY / max) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  const isOpen = useCallback((id: string) => open.has(id), [open]);

  const toggle = useCallback((id: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const projectIds = useMemo(() => portfolio.projects.map((p) => `project:${p.slug}`), []);
  const experienceIds = useMemo(() => portfolio.experiences.map((e) => `job:${e.id}`), []);

  const expandAll = useCallback(() => {
    setOpen(new Set([...SECTION_IDS, ...projectIds, ...experienceIds]));
  }, [projectIds, experienceIds]);

  const collapseAll = useCallback(() => setOpen(new Set()), []);

  const reveal = useCallback((id: string) => {
    setOpen((prev) => new Set([...prev, id]));
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  // Hover preview follows the pointer without re-rendering on every move.
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const place = () => {
      const el = previewRef.current;
      if (!el) return;
      const x = Math.min(pointer.current.x + 28, window.innerWidth - el.offsetWidth - 16);
      const y = Math.min(pointer.current.y + 20, window.innerHeight - el.offsetHeight - 16);
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const onMove = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
      if (preview) place();
    };
    if (preview) place();
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [preview]);

  const showPreview = (src: string) => (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    setPreview(src);
  };
  const hidePreview = () => setPreview(null);

  const email = portfolio.contact.email;
  const github = portfolio.socials.find((s) => s.title === "Github")?.link ?? "";
  const linkedin = portfolio.socials.find((s) => s.title === "LinkedIn")?.link ?? "";

  return (
    <div className={`${styles.root} ${fontClassName ?? ""}`}>
      <a className={styles.skip} href="#projects">
        Skip to projects
      </a>

      <header className={styles.topbar}>
        <span className={styles.file}>
          <span className={styles.fileDot} aria-hidden="true" />
          mandar.tsx
        </span>
        <nav className={styles.topnav} aria-label="Elsewhere">
          <ThemePicker theme={theme} onChange={setTheme} />
          <a href="/resume">
            <Punct>&lt;</Punct>
            <Tag>a</Tag>
            <Punct>&gt;</Punct>
            <span className={styles.accent}>Résumé</span>
            <Punct>&lt;/</Punct>
            <Tag>a</Tag>
            <Punct>&gt;</Punct>
          </a>
          <a href="/classic">
            <Punct>&lt;</Punct>
            <Tag>a</Tag>
            <Punct>&gt;</Punct>
            <span className={styles.accent}>Classic</span>
            <Punct>&lt;/</Punct>
            <Tag>a</Tag>
            <Punct>&gt;</Punct>
          </a>
        </nav>
      </header>

      <main className={styles.code} id="top">
        {/* ── Hero ───────────────────────────────────────── */}
        <Line i={1}>
          <Punct>&lt;</Punct>
          <Tag>h1</Tag>
          <Punct>&gt;</Punct>
          <h1 className={styles.h1} aria-label={portfolio.headerTaglineTwo}>
            <span aria-hidden="true">{name}</span>
          </h1>
          <Punct>&lt;/</Punct>
          <Tag>h1</Tag>
          <Punct>&gt;</Punct>
        </Line>
        <Line i={1}>
          <Punct>&lt;</Punct>
          <Tag>h2</Tag>
          <Punct>&gt;</Punct>
          <p className={styles.h2}>{portfolio.headerTaglineThree}</p>
          <Punct>&lt;/</Punct>
          <Tag>h2</Tag>
          <Punct>&gt;</Punct>
        </Line>
        <Line i={1}>
          <Comment>
            {"// "}
            {portfolio.hero.pitch}
          </Comment>
        </Line>
        <Line i={1}>
          <Comment>
            {"// "}
            {portfolio.hero.location}
            {time ? ` · ${time} ${portfolio.contact.timezoneLabel.split(" ")[0]}` : ""}
          </Comment>
        </Line>
        {portfolio.hero.availability ? (
          <Line i={1}>
            <span className={styles.gitMark} aria-hidden="true" />
            <Tag>export const</Tag> <Key>status</Key> <Punct>=</Punct>{" "}
            <a className={styles.status} href={`mailto:${portfolio.contact.email}`}>
              <span className={styles.punct}>&quot;</span>
              open to work
              <span className={styles.punct}>&quot;</span>
            </a>
            <Punct>;</Punct>
            <span className={styles.cursor} aria-hidden="true" />
          </Line>
        ) : null}
        <Gap />
        <Gap />

        {/* ── Projects ───────────────────────────────────── */}
        <Fold id="projects" label="Projects" i={1} open={isOpen("projects")} onToggle={toggle}>
          <Fold id="work" label="Selected" i={2} open={isOpen("work")} onToggle={toggle}>
            {portfolio.projects.map((project, index) => {
              const id = `project:${project.slug}`;
              const expanded = isOpen(id);
              return (
                <div
                  key={project.slug}
                  className={styles.project}
                  onPointerEnter={showPreview(project.imageSrc)}
                  onPointerLeave={hidePreview}
                >
                  <Line i={3} id={id}>
                    <button
                      type="button"
                      className={styles.inlineToggle}
                      aria-expanded={expanded}
                      aria-controls={`${id}-body`}
                      onClick={() => toggle(id)}
                    >
                      <span className={styles.caret} data-open={expanded} aria-hidden="true">
                        ▶
                      </span>
                      <Punct>&lt;</Punct>
                      <Tag>project</Tag>
                      <span className={styles.hideNarrow}>
                        {" "}
                        <Key>n</Key>
                        <Punct>=</Punct>
                        <Str>{String(index + 1).padStart(2, "0")}</Str> <Key>year</Key>
                        <Punct>=</Punct>
                        <Str>{project.year}</Str>
                      </span>
                      <Punct>&gt;</Punct>
                      <span className={styles.projectTitle}>{project.title}</span>
                      {expanded ? null : (
                        <>
                          <Punct>&lt;/</Punct>
                          <Tag>project</Tag>
                          <Punct>&gt;</Punct>
                        </>
                      )}
                    </button>
                    {expanded ? null : (
                      <Comment className={styles.hideNarrow}>
                        {"  // "}
                        {project.description}
                      </Comment>
                    )}
                  </Line>
                  {expanded ? (
                    <div id={`${id}-body`}>
                      <Line i={4} wrap>
                        <Punct>&lt;</Punct>
                        <Tag>p</Tag>
                        <Punct>&gt;</Punct>
                        <span className={styles.prose}>{project.contribution}</span>
                        <Punct>&lt;/</Punct>
                        <Tag>p</Tag>
                        <Punct>&gt;</Punct>
                      </Line>
                      <Line i={4}>
                        <Punct>&lt;</Punct>
                        <Tag>stack</Tag>
                        <Punct>&gt;</Punct>
                        <span className={styles.value}>{(project.technologies ?? project.tags).join(", ")}</span>
                        <Punct>&lt;/</Punct>
                        <Tag>stack</Tag>
                        <Punct>&gt;</Punct>
                      </Line>
                      <Line i={4}>
                        <Punct>&lt;</Punct>
                        <Tag>a</Tag> <Key>href</Key>
                        <Punct>=&quot;</Punct>
                        <a
                          className={styles.link}
                          href={project.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {prettyUrl(project.url)}
                          <span className={styles.srOnly}> (opens in a new tab)</span>
                        </a>
                        <Punct>&quot; /&gt;</Punct>
                        {project.status && project.status !== "Completed" ? (
                          <Comment>{`  // ${project.status.toLowerCase()}`}</Comment>
                        ) : null}
                      </Line>
                      <Line i={3}>
                        <Punct>&lt;/</Punct>
                        <Tag>project</Tag>
                        <Punct>&gt;</Punct>
                      </Line>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </Fold>
        </Fold>
        <Gap />

        {/* ── Experience ─────────────────────────────────── */}
        <Fold id="experience" label="Experience" i={1} open={isOpen("experience")} onToggle={toggle}>
          {portfolio.experiences.map((job, index) => {
            const id = `job:${job.id}`;
            const expanded = isOpen(id);
            const last = index === portfolio.experiences.length - 1;
            return (
              <div key={job.id}>
                <Line i={2}>
                  <button
                    type="button"
                    className={styles.inlineToggle}
                    aria-expanded={expanded}
                    aria-controls={`${id}-body`}
                    onClick={() => toggle(id)}
                  >
                    <span className={styles.caret} data-open={expanded} aria-hidden="true">
                      ▶
                    </span>
                    <Punct>{"{ "}</Punct>
                    <Key>role</Key>
                    <Punct>: </Punct>
                    <Str quoted>{job.position}</Str>
                    <Punct>, </Punct>
                    <Key>at</Key>
                    <Punct>: </Punct>
                    <Str quoted>{job.company}</Str>
                    {expanded ? null : <Punct>{` }${last ? "" : ","}`}</Punct>}
                  </button>
                  {expanded ? null : (
                    <Comment className={styles.hideNarrow}>
                      {"  // "}
                      {shortDates(job.dates)}
                    </Comment>
                  )}
                </Line>
                {expanded ? (
                  <div id={`${id}-body`}>
                    <Line i={4}>
                      <Key>when</Key>
                      <Punct>: </Punct>
                      <Str quoted>{shortDates(job.dates)}</Str>
                      <Punct>,</Punct>
                    </Line>
                    <Line i={4}>
                      <Key>stack</Key>
                      <Punct>: [</Punct>
                      {(job.stack ?? []).map((item, i, all) => (
                        <span key={item}>
                          <Str quoted>{item}</Str>
                          {i < all.length - 1 ? <Punct>, </Punct> : null}
                        </span>
                      ))}
                      <Punct>],</Punct>
                    </Line>
                    <Line i={4}>
                      <Key>did</Key>
                      <Punct>: [</Punct>
                    </Line>
                    {job.bullets.map((bullet) => (
                      <Line i={5} wrap key={bullet}>
                        <Str quoted>{bullet}</Str>
                        <Punct>,</Punct>
                      </Line>
                    ))}
                    <Line i={4}>
                      <Punct>],</Punct>
                    </Line>
                    <Line i={2}>
                      <Punct>{`}${last ? "" : ","}`}</Punct>
                    </Line>
                  </div>
                ) : null}
              </div>
            );
          })}
        </Fold>
        <Gap />

        {/* ── Stack ──────────────────────────────────────── */}
        <Fold id="stack" label="Stack" i={1} open={isOpen("stack")} onToggle={toggle}>
          {portfolio.technicalStack.map((group) => (
            <Line i={2} wrap key={group.id}>
              <Key>{group.label.toLowerCase()}</Key>
              <Punct>: [</Punct>
              {group.items.map((item, i) => (
                <span key={item}>
                  <Str quoted>{item}</Str>
                  {i < group.items.length - 1 ? <Punct>, </Punct> : null}
                </span>
              ))}
              <Punct>],</Punct>
            </Line>
          ))}
        </Fold>
        <Gap />

        {/* ── About ──────────────────────────────────────── */}
        <Fold id="about" label="About" i={1} open={isOpen("about")} onToggle={toggle}>
          <Line i={2}>
            <Comment>{"/*"}</Comment>
          </Line>
          <Line i={2} wrap>
            <span className={styles.prose}>{portfolio.aboutCopy}</span>
          </Line>
          <Line i={2} wrap>
            <span className={styles.prose}>{portfolio.capabilitiesIntro}</span>
          </Line>
          <Line i={2}>
            <Comment>{"*/"}</Comment>
          </Line>
          <Line i={2}>
            <Key>education</Key>
            <Punct>: </Punct>
            <Str quoted>{`${resumeDocument.education[0].degree}, ${resumeDocument.education[0].school}`}</Str>
            <Punct>,</Punct>
          </Line>
          <Line i={2}>
            <Key>experience</Key>
            <Punct>: </Punct>
            <Str quoted>{`${portfolio.stats.yearsExperience} years`}</Str>
            <Punct>,</Punct>
          </Line>
          <Line i={2} wrap>
            <Key>exploring</Key>
            <Punct>: [</Punct>
            {portfolio.exploring.map((item, i) => (
              <span key={item}>
                <Str quoted>{item.toLowerCase()}</Str>
                {i < portfolio.exploring.length - 1 ? <Punct>, </Punct> : null}
              </span>
            ))}
            <Punct>],</Punct>
          </Line>
        </Fold>
        <Gap />

        {/* ── Contact ────────────────────────────────────── */}
        <Fold id="contact" label="Contact" i={1} open={isOpen("contact")} onToggle={toggle}>
          <Line i={2}>
            <Comment>{`// ${portfolio.contact.cta}`}</Comment>
          </Line>
          <LinkLine href={`mailto:${email}`} label={`mailto:${email}`} />
          <LinkLine href={github} label={prettyUrl(github)} external />
          <LinkLine href={linkedin} label={prettyUrl(linkedin)} external />
          <LinkLine href={resumeDocument.pdfPath} label={`résumé.pdf`} external />
        </Fold>
        <Gap />
        <Line i={1}>
          <Comment>{`// ${portfolio.contact.credit} · ${portfolio.contact.colophon.replace(", GSAP & Three.js", "")}`}</Comment>
        </Line>
        {Array.from({ length: 6 }, (_, i) => (
          <Gap key={i} />
        ))}
      </main>

      <div
        ref={previewRef}
        className={styles.preview}
        data-visible={preview ? "true" : "false"}
        aria-hidden="true"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" width={320} height={200} />
        ) : null}
      </div>

      <FloatingHead />

      <footer className={styles.statusbar} aria-label="Status bar">
        <span>⎇ main</span>
        <span>{section === "hero" ? "mandar.tsx" : `mandar.tsx › ${section}`}</span>
        <span className={styles.statusSpacer} />
        <span className={styles.statusOptional}>{progress}%</span>
        <span className={styles.statusOptional}>{EDITOR_THEMES.find((t) => t.id === theme)?.label}</span>
        <span className={styles.statusOptional}>UTF-8</span>
        <span className={styles.statusOptional}>TSX</span>
        <span>{time ? `${time} IST` : "IST"}</span>
      </footer>

      <Terminal
        projects={portfolio.projects}
        email={email}
        onExpandAll={expandAll}
        onCollapseAll={collapseAll}
        onReveal={reveal}
        theme={theme}
        onTheme={setTheme}
      />
    </div>
  );
}

function LinkLine({ href, label, external }: { href: string; label: string; external?: boolean }) {
  return (
    <Line i={2}>
      <Punct>&lt;</Punct>
      <Tag>a</Tag> <Key>href</Key>
      <Punct>=&quot;</Punct>
      <a
        className={styles.link}
        href={href}
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {label}
        {external ? <span className={styles.srOnly}> (opens in a new tab)</span> : null}
      </a>
      <Punct>&quot;&gt;&lt;/</Punct>
      <Tag>a</Tag>
      <Punct>&gt;&lt;</Punct>
      <Tag>br</Tag>
      <Punct>/&gt;</Punct>
    </Line>
  );
}
