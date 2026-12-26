import type { CSSProperties, ReactNode } from "react";

import styles from "./EditorHome.module.css";

type LineProps = {
  /** Indent level, in editor tab stops. */
  i?: number;
  id?: string;
  /** Long prose: wrap with a hanging indent instead of overflowing. */
  wrap?: boolean;
  children?: ReactNode;
};

/** One numbered source line. Numbers come from a CSS counter, so folded lines simply disappear. */
export function Line({ i = 0, id, wrap, children }: LineProps) {
  return (
    <div
      id={id}
      className={`${styles.line}${wrap ? ` ${styles.wrap}` : ""}`}
      style={{ "--i": i } as CSSProperties}
    >
      {children}
    </div>
  );
}

export function Gap() {
  return <Line />;
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className={styles.tag}>{children}</span>;
}

export function Key({ children }: { children: ReactNode }) {
  return <span className={styles.key}>{children}</span>;
}

export function Punct({ children }: { children: ReactNode }) {
  return <span className={styles.punct}>{children}</span>;
}

export function Str({ children, quoted }: { children: ReactNode; quoted?: boolean }) {
  return (
    <span className={styles.str}>
      {quoted ? <span className={styles.punct}>&quot;</span> : null}
      {children}
      {quoted ? <span className={styles.punct}>&quot;</span> : null}
    </span>
  );
}

export function Comment({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`${styles.comment}${className ? ` ${className}` : ""}`}>{children}</span>;
}

type FoldProps = {
  id: string;
  label: string;
  i: number;
  open: boolean;
  onToggle: (id: string) => void;
  children: ReactNode;
};

/** A collapsible `Label [ … ]` block, like a folded region in an editor. */
export function Fold({ id, label, i, open, onToggle, children }: FoldProps) {
  return (
    <section aria-labelledby={`${id}-label`}>
      <Line i={i} id={id}>
        <button
          type="button"
          className={styles.foldToggle}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => onToggle(id)}
        >
          <span className={styles.foldCaret} data-open={open} aria-hidden="true">
            ▶
          </span>
          <h2 className={styles.foldLabel} id={`${id}-label`}>
            {label}
          </h2>
        </button>
        <span className={styles.bracket}>{open ? "[" : "[...]"}</span>
      </Line>
      {open ? (
        <div id={`${id}-body`}>
          {children}
          <Line i={i + 1}>
            <span className={styles.bracket}>]</span>
          </Line>
        </div>
      ) : null}
    </section>
  );
}
