"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useCatalogScroll } from "@/hooks/useCatalogScroll";
import { PixelIcon } from "@/components/PixelIcon";
import type { Project } from "@/lib/types";

import styles from "./AllProjectsCatalog.module.css";

type AllProjectsCatalogProps = {
  projects: Project[];
  isOpen: boolean;
  isReady: boolean;
  onClose: () => void;
  onOpenDetail?: (project: Project) => void;
};

export function AllProjectsCatalog({
  projects,
  isOpen,
  isReady,
  onClose,
  onOpenDetail,
}: AllProjectsCatalogProps) {
  const catalogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useCatalogScroll({
    wrapperRef: scrollRef,
    contentRef: listRef,
    enabled: isOpen && isReady,
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      ref={catalogRef}
      className={`${styles.catalog} ${isReady ? styles.catalogOpen : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="all-projects-title"
      data-cursor-surface
    >
      <header className={styles.header}>
        <div className={styles.headerMeta}>
          <p className={styles.eyebrow}>Project index</p>
          <h2 id="all-projects-title" className={styles.title}>
            All Projects
          </h2>
        </div>
        <button
          type="button"
          className={`${styles.closeButton} pi-host`}
          onClick={onClose}
          data-cursor="interactive"
          aria-label="Close all projects"
        >
          <PixelIcon name="x" />
        </button>
      </header>

      <div ref={scrollRef} className={styles.scrollArea}>
        <div ref={listRef} className={styles.list}>
          {projects.map((project, index) => (
            <div key={project.id} className={styles.item} data-catalog-item>
              <p className={styles.index}>
                {String(index + 1).padStart(2, "0")}
              </p>

              <div className={styles.body}>
                <a
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.thumb}
                  data-catalog-thumb
                  data-cursor="project"
                >
                  <Image
                    src={project.imageSrc}
                    alt=""
                    fill
                    sizes="(max-width: 900px) 100vw, 180px"
                    className={styles.thumbImage}
                  />
                </a>

                <div className={styles.copy} data-catalog-copy>
                  <p className={styles.meta}>
                    {project.year ?? "—"}
                    {project.status ? ` · ${project.status}` : ""}
                  </p>
                  <h3 className={styles.projectTitle}>{project.title}</h3>
                  <p className={styles.description}>
                    {project.impact ?? project.description}
                  </p>
                  <p className={styles.tags}>
                    {(project.technologies ?? project.tags).join(" · ")}
                  </p>
                  <div className={styles.itemActions}>
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-cursor="project"
                      className="pi-host"
                    >
                      Live Demo <PixelIcon name="arrow-out" />
                    </a>
                    {onOpenDetail ? (
                      <button
                        type="button"
                        onClick={() => onOpenDetail(project)}
                        data-cursor="button"
                      >
                        Case Study →
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className={styles.side}>
                {project.year ? (
                  <p className={styles.year}>{project.year}</p>
                ) : null}
                <span className={styles.arrow} aria-hidden="true">
                  <PixelIcon name="arrow-out" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
