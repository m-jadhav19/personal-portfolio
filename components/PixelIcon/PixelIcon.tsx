import { PIXEL_ICONS, type PixelIconName } from "./icons";

type PixelIconProps = {
  name: PixelIconName;
  /** Rendered size in px. 24 keeps every pixel on exactly 2 screen pixels. */
  size?: number;
  className?: string;
};

/**
 * One-pixel-thick icon drawn on an 11 × 11 grid. Decorative only: give the
 * host element a visible label or an aria-label. Put `pi-host` on the
 * interactive element that should play the hover, focus and click motion.
 */
export function PixelIcon({ name, size = 24, className }: PixelIconProps) {
  return (
    <svg
      className={`pi pi-${name}${className ? ` ${className}` : ""}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      style={{ overflow: "visible", flexShrink: 0 }}
    >
      <g className="pi-p-all">
        {PIXEL_ICONS[name].map((part) => (
          <g
            key={part.part}
            className={`pi-p-${part.part}`}
            style={part.hidden ? { opacity: 0 } : undefined}
          >
            {part.rects.map(([x, y, width]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width={width} height={2} />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}
