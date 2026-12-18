"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { Magnetic } from "@/components/Cursor/Magnetic";
import { PixelIcon } from "@/components/PixelIcon";
import { portfolio } from "@/content/portfolio";
import type { Project } from "@/lib/types";
import {
  lockPageScroll,
  resetPageScrollLock,
  unlockPageScroll,
} from "@/lib/scrollLock";

import { ProjectDetail } from "./ProjectDetail";
import { ProjectMedia } from "./ProjectMedia";
import { carouselOffset, wrapIndex } from "./projectMotion";
import styles from "./FeaturedWork.module.css";

function chapterMeta(project: Project) {
  const stack = project.technologies ?? project.tags;
  return [project.year, stack.join(" / ")].filter(Boolean).join("  ·  ");
}

const SWIPE_PX = 40;
const COMPACT_QUERY = "(max-width: 1199px)";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Largest 16/10 card whose coverflow stack still ends inside the carousel. */
function fitCarouselCard(
  carousel: HTMLElement,
  viewport: HTMLElement,
  slides: (HTMLElement | null)[],
  activeIndex: number,
  count: number,
) {
  if (window.matchMedia(COMPACT_QUERY).matches) {
    carousel.style.removeProperty("--card-w");
    return;
  }

  const carouselWidth = carousel.clientWidth;
  const maxCardHeight = Math.max(
    240,
    window.innerHeight - (Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-height")) || 80) - 160,
  );
  const maxByHeight = maxCardHeight * 1.6;
  let card = Math.min(carouselWidth / 1.35, maxByHeight);

  for (let step = 0; step < 4; step += 1) {
    carousel.style.setProperty("--card-w", `${card}px`);
    const active = viewport.getBoundingClientRect();
    if (active.width < 1) return;

    let fanRight = active.right;
    slides.forEach((slide, index) => {
      if (!slide) return;
      const offset = carouselOffset(index, activeIndex, count);
      if (offset < 0 || offset > 2) return;
      fanRight = Math.max(fanRight, slide.getBoundingClientRect().right);
    });

    const span = (fanRight - active.left) / active.width;
    if (!Number.isFinite(span) || span < 1) return;
    const fitted = Math.min((carouselWidth - 4) / span, maxByHeight);
    if (Math.abs(fitted - card) < 0.75) {
      card = fitted;
      break;
    }
    card = fitted;
  }

  carousel.style.setProperty("--card-w", `${Math.floor(card)}px`);
}

/**
 * Coverflow pose for a slide, from the old 3D work carousel. On wide
 * screens the cards fan out to the right of the copy column, so earlier
 * slides slip away to the left; on narrower screens they peek on both sides.
 */
function slidePose(offset: number, compact: boolean) {
  const distance = Math.abs(offset);
  if (compact) {
    return {
      xPercent: offset * 92,
      z: distance === 0 ? 0 : -220 - distance * 80,
      rotationY: offset * -12,
      scale: distance === 0 ? 1 : 0.86,
      opacity: distance === 0 ? 1 : distance === 1 ? 0.35 : 0,
      zIndex: 100 - distance * 10,
    };
  }
  if (offset < 0) {
    return { xPercent: -24, z: -160, rotationY: 0, scale: 0.92, opacity: 0, zIndex: 50 };
  }
  return {
    xPercent: offset === 0 ? 0 : 58 + offset * 16,
    z: offset === 0 ? 0 : -200 - offset * 110,
    rotationY: offset === 0 ? 0 : -28,
    scale: offset === 0 ? 1 : 0.68 - (offset - 1) * 0.06,
    opacity: offset === 0 ? 1 : offset === 1 ? 0.45 : offset === 2 ? 0.16 : 0,
    zIndex: 100 - offset * 10,
  };
}

export function FeaturedWork() {
  const sectionRef = useRef<HTMLElement>(null);
  const projects = portfolio.projects;
  const total = String(projects.length).padStart(2, "0");

  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const carouselRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const hasPosedRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const count = projects.length;

  const goTo = useCallback(
    (index: number) => setActiveIndex(wrapIndex(index, count)),
    [count],
  );
  const goPrev = useCallback(() => setActiveIndex((i) => wrapIndex(i - 1, count)), [count]);
  const goNext = useCallback(() => setActiveIndex((i) => wrapIndex(i + 1, count)), [count]);
  const [detailProject, setDetailProject] = useState<Project | null>(null);

  const openDetail = useCallback((project: Project) => {
    setDetailProject(project);
    lockPageScroll();
  }, []);

  const closeDetail = useCallback(() => {
    setDetailProject(null);
    unlockPageScroll();
    ScrollTrigger.refresh();
  }, []);

  // Back to the first project when the nav jumps to this section.
  useEffect(() => {
    const onNavigate = () => setActiveIndex(0);
    window.addEventListener("projects:navigate", onNavigate);
    return () => window.removeEventListener("projects:navigate", onNavigate);
  }, []);

  // Pose every slide round the active one; re-pose when the layout changes.
  useEffect(() => {
    const compactQuery = window.matchMedia(COMPACT_QUERY);

    const pose = (animate: boolean) => {
      const compact = compactQuery.matches;
      slideRefs.current.forEach((slide, index) => {
        if (!slide) return;
        const vars = slidePose(carouselOffset(index, activeIndex, count), compact);
        if (animate) {
          gsap.to(slide, { ...vars, duration: 0.75, ease: "power3.out", overwrite: true });
        } else {
          gsap.set(slide, vars);
        }
      });
    };

    pose(hasPosedRef.current && !prefersReducedMotion());
    hasPosedRef.current = true;

    const onBreakpoint = () => pose(false);
    compactQuery.addEventListener("change", onBreakpoint);
    return () => compactQuery.removeEventListener("change", onBreakpoint);
  }, [activeIndex, count]);

  // Size the active card so the coverflow stack ends on the row's right edge.
  useEffect(() => {
    let frame = 0;
    const fit = () => {
      const carousel = carouselRef.current;
      const viewport = viewportRef.current;
      if (!carousel || !viewport) return;
      if (slideRefs.current.some((slide) => slide && gsap.isTweening(slide))) {
        frame = window.requestAnimationFrame(fit);
        return;
      }
      fitCarouselCard(
        carousel,
        viewport,
        slideRefs.current,
        activeIndexRef.current,
        count,
      );
    };

    fit();
    window.addEventListener("resize", fit);
    const carousel = carouselRef.current;
    const observer = carousel ? new ResizeObserver(fit) : null;
    if (carousel && observer) observer.observe(carousel);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, [count]);

  // The copy under the cards swaps with a short rise.
  useEffect(() => {
    const copy = copyRef.current;
    if (!copy || !hasPosedRef.current || prefersReducedMotion()) return;
    const tween = gsap.fromTo(
      copy.querySelectorAll("[data-copy-active] [data-copy-line]"),
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: "power3.out", stagger: 0.05 },
    );
    return () => {
      tween.kill();
    };
  }, [activeIndex]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      }
    },
    [goNext, goPrev],
  );

  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
  }, []);

  const onPointerUp = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const start = pointerStartRef.current;
      pointerStartRef.current = null;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) goNext();
      else goPrev();
    },
    [goNext, goPrev],
  );

  useEffect(() => {
    return () => {
      resetPageScrollLock();
    };
  }, []);

  return (
    <>
      {/* Anchor sits outside the pinned track so hash/nav lands on chapter 01 */}
      <div id="projects" className={styles.projectsAnchor} aria-hidden="true" />
      <section ref={sectionRef} className={styles.featuredWork} aria-label="Projects">
        <div className={styles.stage}>
          <div className={styles.stageTop}>
            <p className={styles.label}>Projects</p>
            <p className={styles.counter}>
              <span>{String(activeIndex + 1).padStart(2, "0")}</span>
              <span className={styles.counterDivider} aria-hidden="true">
                /
              </span>
              <span>{total}</span>
            </p>
          </div>

          <div
            className={styles.layout}
            role="region"
            aria-roledescription="carousel"
            aria-label="Projects"
            onKeyDown={onKeyDown}
          >
            <div ref={copyRef} className={styles.copy}>
              {/* Every project's copy shares one grid cell, so the column is
                  always as tall as the longest one and the buttons below
                  never move. Only the active copy is visible. */}
              <div className={styles.copyStack} aria-live="polite">
                {projects.map((project, index) => {
                  const isActive = index === activeIndex;
                  return (
                    <div
                      key={project.id}
                      className={styles.copyText}
                      data-copy-active={isActive ? "" : undefined}
                      aria-hidden={isActive ? undefined : true}
                    >
                      <p className={styles.chapterIndex} data-copy-line>
                        {String(index + 1).padStart(2, "0")} / {total}
                      </p>
                      <h2 className={styles.title} data-copy-line>
                        {project.title}
                      </h2>
                      <p className={styles.description} data-copy-line>
                        {project.impact ?? project.description}
                      </p>
                      <p className={styles.meta} data-copy-line>
                        {chapterMeta(project)}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className={styles.copyActions}>
                <button
                  type="button"
                  className={styles.caseStudy}
                  data-cursor="button"
                  onClick={() => openDetail(projects[activeIndex])}
                >
                  Case study
                </button>
              </div>
              <div className={styles.navRow}>
              <button
                type="button"
                className={`${styles.navButton} ${styles.navPrev} pi-host`}
                data-cursor="button"
                aria-label="Previous project"
                onClick={goPrev}
              >
                <span className={styles.navIconLeft}>
                  <PixelIcon name="arrow-up" />
                </span>
              </button>
              <button
                type="button"
                className={`${styles.navButton} ${styles.navNext} pi-host`}
                data-cursor="button"
                aria-label="Next project"
                onClick={goNext}
              >
                <span className={styles.navIconRight}>
                  <PixelIcon name="arrow-up" />
                </span>
              </button>
              </div>
            </div>

            <div ref={carouselRef} className={styles.carousel}>
              <div
                ref={viewportRef}
                className={styles.viewport}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={() => {
                  pointerStartRef.current = null;
                }}
              >
                {projects.map((project, index) => {
                  const isActive = index === activeIndex;
                  return (
                    <div
                      key={project.id}
                      ref={(node) => {
                        slideRefs.current[index] = node;
                      }}
                      className={styles.slide}
                      role="group"
                      aria-roledescription="slide"
                      aria-label={`${index + 1} of ${count}: ${project.title}`}
                      aria-hidden={isActive ? undefined : true}
                      data-active={isActive ? "" : undefined}
                      onClick={isActive ? undefined : () => goTo(index)}
                    >
                      <div
                        className={styles.slideInner}
                        {...(!isActive ? { inert: true } : {})}
                      >
                        <ProjectMedia project={project} priority={index === 0}>
                          <Magnetic className={styles.liveSlot} strength={0.16}>
                            <a
                              href={project.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.liveButton} pi-host`}
                              data-cursor="project"
                            >
                              Live <PixelIcon name="arrow-out" />
                            </a>
                          </Magnetic>
                        </ProjectMedia>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

      </section>

      <ProjectDetail
        project={detailProject}
        isOpen={Boolean(detailProject)}
        onClose={closeDetail}
      />
    </>
  );
}
