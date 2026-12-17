"use client";

import { useEffect, useRef } from "react";

import { bindScrambleOnView } from "@/animations/scramble";

type ScrambleTextProps = {
  text: string;
  as?: "h1" | "h2" | "h3" | "span" | "p";
  className?: string;
  "data-featured-heading"?: boolean;
};

export function ScrambleText({
  text,
  as: Tag = "span",
  className,
  "data-featured-heading": dataFeaturedHeading,
}: ScrambleTextProps) {
  const visualRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = visualRef.current;
    if (!element) return;
    return bindScrambleOnView(element, text);
  }, [text]);

  return (
    <Tag
      className={className}
      {...(dataFeaturedHeading ? { "data-featured-heading": true } : {})}
    >
      <span className="sr-only">{text}</span>
      <span ref={visualRef} aria-hidden="true">
        {text}
      </span>
    </Tag>
  );
}
