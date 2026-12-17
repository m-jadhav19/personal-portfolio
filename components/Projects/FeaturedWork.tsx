"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {
  isBarOverlayAnimating,
  playBarCover,
  playBarReveal,
  prefersReducedBarMotion,
} from "@/animations/barOverlay";
import { Magnetic } from "@/components/Cursor/Magnetic";
import { PixelIcon } from "@/components/PixelIcon";
import { portfolio } from "@/content/portfolio";
import type { Project } from "@/lib/types";
import {
  lockPageScroll,
  resetPageScrollLock,
  unlockPageScroll,
} from "@/lib/scrollLock";

import { AllProjectsCatalog } from "./AllProjectsCatalog";
import { ProjectDetail } from "./ProjectDetail";
import { ProjectMedia } from "./ProjectMedia";
import {
  carouselOffset,
  dialTurnDegrees,
  selectFeaturedProjects,
  wrapIndex,
} from "./projectMotion";
import styles from "./FeaturedWork.module.css";

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

const DIAL_CENTER = 36;
const DIAL_RADIUS = 27;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

function dialOffset(turn: number) {
  return DIAL_CIRCUMFERENCE * (1 - turn / 360);
}

function dialNotch(index: number, count: number, active: boolean) {
  const degrees = -90 + dialTurnDegrees(index, count);
  const radians = (degrees * Math.PI) / 180;
  const outer = DIAL_RADIUS;
  const inner = outer - (active ? 8 : 5);
  return {
    x1: DIAL_CENTER + Math.cos(radians) * inner,
    y1: DIAL_CENTER + Math.sin(radians) * inner,
    x2: DIAL_CENTER + Math.cos(radians) * outer,
    y2: DIAL_CENTER + Math.sin(radians) * outer,
  };
}

function chapterMeta(project: Project) {
  const stack = project.technologies ?? project.tags;
  return [project.year, stack.join(" / ")].filter(Boolean).join("  ·  ");
}

const SWIPE_PX = 40;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Coverflow pose for a slide, from the old 3D work carousel. */
function slidePose(offset: number, compact: boolean) {
  const distance = Math.abs(offset);
  const isActive = distance === 0;
  const isNeighbour = distance === 1;
  return {
    xPercent: offset * (compact ? 92 : 70),
    z: isActive ? 0 : -220 - distance * 80,
    rotationY: offset * (compact ? -12 : -32),
    scale: isActive ? 1 : compact ? 0.86 : 0.8,
    opacity: isActive ? 1 : isNeighbour ? (compact ? 0.35 : 0.5) : 0,
    zIndex: 100 - distance * 10,
  };
}

export function FeaturedWork() {
  const sectionRef = useRef<HTMLElement>(null);
  const allProjects = portfolio.projects;
  const projects = selectFeaturedProjects(allProjects);
  const total = String(projects.length).padStart(2, "0");
  const hasMoreProjects = allProjects.length > projects.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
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
  const dialArcRef = useRef<SVGCircleElement>(null);
  const dialNeedleRef = useRef<SVGGElement>(null);
  const dialTurnRef = useRef({ turn: dialTurnDegrees(0, projects.length) });
  const [isCatalogMounted, setIsCatalogMounted] = useState(false);
  const [isCatalogReady, setIsCatalogReady] = useState(false);
  const [detailProject, setDetailProject] = useState<Project | null>(null);
  const isTransitioningRef = useRef(false);

  const openCatalog = useCallback(async () => {
    if (isTransitioningRef.current || isBarOverlayAnimating()) return;

    isTransitioningRef.current = true;
    setIsCatalogMounted(true);
    setIsCatalogReady(false);
    lockPageScroll();

    try {
      if (prefersReducedBarMotion()) {
        setIsCatalogReady(true);
        return;
      }

      await playBarCover();
      flushSync(() => {
        setIsCatalogMounted(true);
        setIsCatalogReady(true);
      });
      await nextFrame();
      await playBarReveal();
    } catch {
      setIsCatalogMounted(false);
      setIsCatalogReady(false);
      unlockPageScroll();
      ScrollTrigger.refresh();
    } finally {
      isTransitioningRef.current = false;
    }
  }, []);

  const closeCatalog = useCallback(async () => {
    if (isTransitioningRef.current || isBarOverlayAnimating()) return;

    isTransitioningRef.current = true;

    try {
      if (prefersReducedBarMotion()) {
        setIsCatalogReady(false);
        setIsCatalogMounted(false);
        unlockPageScroll();
        ScrollTrigger.refresh();
        return;
      }

      await playBarCover();
      flushSync(() => {
        setIsCatalogReady(false);
        setIsCatalogMounted(false);
      });
      unlockPageScroll();
      ScrollTrigger.refresh();
      await nextFrame();
      await playBarReveal();
    } catch {
      setIsCatalogReady(false);
      setIsCatalogMounted(false);
      unlockPageScroll();
      ScrollTrigger.refresh();
    } finally {
      isTransitioningRef.current = false;
    }
  }, []);

  const openDetail = useCallback((project: Project) => {
    setDetailProject(project);
    lockPageScroll();
  }, []);

  const closeDetail = useCallback(() => {
    setDetailProject(null);
    if (!isCatalogMounted) {
      unlockPageScroll();
      ScrollTrigger.refresh();
    }
  }, [isCatalogMounted]);

  // Back to the first project when the nav jumps to this section.
  useEffect(() => {
    const onNavigate = () => setActiveIndex(0);
    window.addEventListener("projects:navigate", onNavigate);
    return () => window.removeEventListener("projects:navigate", onNavigate);
  }, []);

  // Pose every slide round the active one; re-pose when the layout changes.
  useEffect(() => {
    const compactQuery = window.matchMedia("(max-width: 767px)");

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

    const onLayout = () => pose(false);
    compactQuery.addEventListener("change", onLayout);
    return () => compactQuery.removeEventListener("change", onLayout);
  }, [activeIndex, count]);

  // The copy under the cards swaps with a short rise.
  useEffect(() => {
    const copy = copyRef.current;
    if (!copy || !hasPosedRef.current || prefersReducedMotion()) return;
    const tween = gsap.fromTo(
      copy.querySelectorAll("[data-copy-line]"),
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

  useEffect(() => {
    const arc = dialArcRef.current;
    const needle = dialNeedleRef.current;
    if (!arc || !needle) return;

    const state = dialTurnRef.current;
    const apply = () => {
      arc.style.strokeDashoffset = String(dialOffset(state.turn));
      needle.style.transform = `rotate(${state.turn}deg)`;
    };

    const tween = gsap.to(state, {
      turn: dialTurnDegrees(activeIndex, projects.length),
      duration: 0.75,
      ease: "power3.out",
      easeReverse: "power3.in",
      overwrite: true,
      onUpdate: apply,
    } as gsap.TweenVars);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      tween.progress(1);
    }

    return () => {
      tween.kill();
    };
  }, [activeIndex, projects.length]);

  return (
    <>
      {/* Anchor sits outside the pinned track so hash/nav lands on chapter 01 */}
      <div id="projects" className={styles.projectsAnchor} aria-hidden="true" />
      <section ref={sectionRef} className={styles.featuredWork} aria-label="Projects">
        <div className={styles.stage}>
          <div className={styles.stageTop}>
            <p className={styles.label}>Projects</p>
            <div className={styles.dial} aria-hidden="true">
              <svg className={styles.dialFace} viewBox="0 0 72 72">
                <circle className={styles.dialPlate} cx="36" cy="36" r="33" />
                <circle className={styles.dialRing} cx="36" cy="36" r={DIAL_RADIUS} />
                <circle
                  ref={dialArcRef}
                  className={styles.dialArc}
                  cx="36"
                  cy="36"
                  r={DIAL_RADIUS}
                  style={{
                    strokeDasharray: DIAL_CIRCUMFERENCE,
                    strokeDashoffset: dialOffset(dialTurnDegrees(0, projects.length)),
                  }}
                  transform="rotate(-90 36 36)"
                />
                {projects.map((project, index) => {
                  const notch = dialNotch(index, projects.length, index === activeIndex);
                  return (
                    <line
                      key={project.id}
                      className={styles.dialNotch}
                      data-current={index === activeIndex ? "" : undefined}
                      x1={notch.x1}
                      y1={notch.y1}
                      x2={notch.x2}
                      y2={notch.y2}
                    />
                  );
                })}
                <g
                  ref={dialNeedleRef}
                  className={styles.dialNeedle}
                  style={{ transform: `rotate(${dialTurnDegrees(0, projects.length)}deg)` }}
                >
                  <line x1="36" y1="34" x2="36" y2="14" />
                  <circle cx="36" cy="36" r="2.4" />
                </g>
              </svg>
            </div>
            <p className={styles.counter}>
              <span>{String(activeIndex + 1).padStart(2, "0")}</span>
              <span className={styles.counterDivider} aria-hidden="true">
                /
              </span>
              <span>{total}</span>
            </p>
          </div>

          <div
            className={styles.carousel}
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured projects"
            onKeyDown={onKeyDown}
          >
            <div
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
                    <div className={styles.slideInner} inert={!isActive}>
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
                        <Magnetic className={styles.infoSlot} strength={0.14}>
                          <button
                            type="button"
                            className={styles.infoButton}
                            data-cursor="button"
                            aria-label={`Read ${project.title}`}
                            onClick={() => openDetail(project)}
                          >
                            <svg
                              className={styles.infoIcon}
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <circle
                                cx="12"
                                cy="12"
                                r="8.25"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.75"
                              />
                              <path
                                d="M12 11.25v5"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.75"
                                strokeLinecap="round"
                              />
                              <circle cx="12" cy="8" r="1" fill="currentColor" />
                            </svg>
                          </button>
                        </Magnetic>
                      </ProjectMedia>
                    </div>
                  </div>
                );
              })}
            </div>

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

          <div ref={copyRef} className={styles.copy} aria-live="polite">
            <p className={styles.chapterIndex} data-copy-line>
              {String(activeIndex + 1).padStart(2, "0")}
            </p>
            <h2 className={styles.title} data-copy-line>
              {projects[activeIndex].title}
            </h2>
            <p className={styles.description} data-copy-line>
              {projects[activeIndex].impact ?? projects[activeIndex].description}
            </p>
            <p className={styles.meta} data-copy-line>
              {chapterMeta(projects[activeIndex])}
            </p>
          </div>
        </div>

        {hasMoreProjects ? (
          <div className={styles.showMoreWrap} data-show-more>
            <Magnetic strength={0.16}>
              <button
                type="button"
                className={`${styles.showMoreBtn} pi-host`}
                data-cursor="button"
                onClick={() => void openCatalog()}
              >
                <PixelIcon name="layout-grid" />
                <span>Show all projects</span>
                <span className={styles.showMoreCount}>
                  {String(allProjects.length).padStart(2, "0")}
                </span>
              </button>
            </Magnetic>
          </div>
        ) : null}
      </section>

      <AllProjectsCatalog
        projects={allProjects}
        isOpen={isCatalogMounted}
        isReady={isCatalogReady}
        onClose={() => void closeCatalog()}
        onOpenDetail={openDetail}
      />

      <ProjectDetail
        project={detailProject}
        isOpen={Boolean(detailProject)}
        onClose={closeDetail}
      />
    </>
  );
}
