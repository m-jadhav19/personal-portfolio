"use client";

import { useEffect, useRef } from "react";

import { MediaBetweenText, type MediaBetweenTextRef } from "@/components/fancy/blocks/media-between-text";

import styles from "./EditorHome.module.css";

type ProjectTitleProps = {
  title: string;
  imageSrc: string;
  /** Opens the thumbnail inside the line. */
  active: boolean;
};

/** A project's name with its thumbnail sliding open between the name and the closing tag. */
export function ProjectTitle({ title, imageSrc, active }: ProjectTitleProps) {
  const ref = useRef<MediaBetweenTextRef>(null);

  useEffect(() => {
    if (active) ref.current?.animate();
    else ref.current?.reset();
  }, [active]);

  return (
    <MediaBetweenText
      ref={ref}
      as="span"
      triggerType="ref"
      firstText={title}
      secondText=""
      mediaType="image"
      mediaUrl={imageSrc}
      alt=""
      className={styles.mediaTitle}
      leftTextClassName={styles.projectTitle}
      mediaContainerClassName={styles.mediaThumb}
      animationVariants={{
        initial: { width: 0, opacity: 0, marginLeft: 0 },
        animate: {
          width: "7.5em",
          opacity: 1,
          marginLeft: "0.75ch",
          transition: { duration: 0.45, type: "spring", bounce: 0.15 },
        },
      }}
    />
  );
}
