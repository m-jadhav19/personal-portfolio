"use client";

import type { Ref } from "react";

import styles from "./Navigation.module.css";

type NavItemProps = {
  number: string;
  label: string;
  href: string;
  isActive?: boolean;
  isPageLink?: boolean;
  wrapRef?: Ref<HTMLDivElement>;
  itemRef?: Ref<HTMLAnchorElement>;
  onNavigate: (id: string) => void;
  onPageNavigate?: (href: string) => void;
  onMouseMove: (event: React.MouseEvent<HTMLDivElement>) => void;
  onMouseLeave: () => void;
};

export function NavItem({
  number,
  label,
  href,
  isActive = false,
  isPageLink = false,
  wrapRef,
  itemRef,
  onNavigate,
  onPageNavigate,
  onMouseMove,
  onMouseLeave,
}: NavItemProps) {
  const id = href.replace(/^#/, "").replace(/^\//, "");
  const className = `${styles.navItem} ${isActive ? styles.navItemActive : ""}`;

  return (
    <div
      ref={wrapRef}
      className={styles.navItemWrap}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      <a
        ref={itemRef}
        href={href}
        className={className}
        data-intro="nav-item"
        data-cursor="nav"
        aria-current={isActive ? (isPageLink ? "page" : "true") : undefined}
        onClick={(event) => {
          event.preventDefault();
          if (isPageLink) {
            onPageNavigate?.(href);
            return;
          }
          onNavigate(href.replace(/^#/, ""));
        }}
      >
        <span className={styles.activeDot} aria-hidden="true" />
        <span className={styles.navNumber}>{number}</span>
        <span className={styles.navLabel}>{label}</span>
      </a>
    </div>
  );
}
