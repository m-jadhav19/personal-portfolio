"use client";

import { useEffect, useRef, useState } from "react";

import { PixelIcon } from "@/components/PixelIcon";

type CopyEmailButtonProps = {
  email: string;
  className?: string;
};

const CONFIRM_MS = 1600;

export function CopyEmailButton({ email, className }: CopyEmailButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), CONFIRM_MS);
  };

  return (
    <button
      type="button"
      className={`${className ?? ""} pi-host`}
      data-cursor="button"
      onClick={() => void copy()}
    >
      {copied ? (
        <span className="pi-pop">
          <PixelIcon name="check" />
          Copied
        </span>
      ) : (
        <span>
          <PixelIcon name="copy" />
          Copy email
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? "Email address copied" : ""}
      </span>
    </button>
  );
}
