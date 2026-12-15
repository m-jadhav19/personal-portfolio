"use client";

import type { Ref } from "react";

import styles from "./Navigation.module.css";

type LogoProps = {
  innerRef?: Ref<HTMLSpanElement>;
  href?: string;
  onClick?: () => void;
};

export function Logo({ innerRef, href = "#top", onClick }: LogoProps) {
  return (
    <a
      href={href}
      className={styles.logo}
      data-cursor="nav"
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
      aria-label={href === "/" ? "Mandar Jadhav — home" : "Mandar Jadhav — back to top"}
    >
      <span ref={innerRef} className={styles.logoInner} data-intro="logo">
        <span className={styles.logoLine1}>Mandar</span>
        <span className={styles.logoLine2}>Jadhav</span>
      </span>
    </a>
  );
}
