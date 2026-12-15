"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";

import { transitionViaOverlay } from "@/lib/routeTransition";

type ResumeTransitionLinkProps = {
  href: string;
  className?: string;
  children: React.ReactNode;
};

export function ResumeTransitionLink({
  href,
  className,
  children,
}: ResumeTransitionLinkProps) {
  const router = useRouter();
  const busy = useRef(false);

  return (
    <a
      href={href}
      className={className}
      data-cursor="link"
      onClick={(event) => {
        event.preventDefault();
        if (busy.current) return;
        busy.current = true;
        void transitionViaOverlay(href, (next) => router.push(next)).finally(
          () => {
            busy.current = false;
          },
        );
      }}
    >
      {children}
    </a>
  );
}
