import { COAT, type Dog } from "./dogTown/dogs";

const INK = "var(--footer-foreground)";
const PAPER = "var(--footer-ink)";

const FILLS: Record<string, string> = {
  "#": INK,
  o: PAPER,
  s: `color-mix(in srgb, ${INK}, ${PAPER} 30%)`,
  g: `color-mix(in srgb, ${PAPER}, ${INK} 22%)`,
  b: `rgb(${COAT.b.join(" ")})`,
  d: `rgb(${COAT.d.join(" ")})`,
  a: `rgb(${COAT.a.join(" ")})`,
};

/** One path per color, with every run of equal pixels as a single box. */
function toPaths(rows: readonly string[]) {
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (const { 0: run, index } of row.matchAll(/([^.])\1*/g)) {
      const box = `M${index} ${y}h${run.length}v1h-${run.length}z`;
      paths.set(run[0], (paths.get(run[0]) ?? "") + box);
    }
  });
  return [...paths];
}

/** The sitting dog from the game, as a small picture for the picker. */
export function DogPortrait({ dog }: { dog: Dog }) {
  const { rows, width, height } = dog.sit;
  const paths = toPaths(rows);
  const silhouette = paths.map(([, path]) => path).join("");
  const scale = 1.5;

  return (
    <svg
      viewBox={`-1 -1 ${width + 2} ${height + 2}`}
      width={(width + 2) * scale}
      height={(height + 2) * scale}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <g fill={dog.outline === "ink" ? INK : PAPER}>
        {["-1 0", "1 0", "0 -1", "0 1"].map((offset) => (
          <path key={offset} d={silhouette} transform={`translate(${offset})`} />
        ))}
      </g>
      {paths.map(([key, path]) => (
        <path key={key} d={path} fill={FILLS[key]} />
      ))}
    </svg>
  );
}
