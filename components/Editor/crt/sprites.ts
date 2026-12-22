/**
 * Hand-drawn 22×22 pixel-art frames of Mandar's portrait for the CRT loader:
 * curly hair, square glasses, full beard. Each expression swaps the eyes and
 * mouth of one base drawing, so every frame lines up dot for dot.
 *
 * Palette letters → indices used by the renderer:
 *   .  0 off          H/G/B  1 ink (hair, glasses frame, beard)
 *   S  2 skin         W      5 hot white (lenses, teeth)
 *   P  0 off (pupils read as black)   R  4 red   A  3 theme accent
 */

export const CRT_GRID = 22;

// prettier-ignore
const BASE = [
  "......HHHH..HHHH......",
  "....HHHHHHHHHHHHHH....",
  "...HHHHHHHHHHHHHHHH...",
  "..HHHHHHHHHHHHHHHHHH..",
  "..HHHHHHHHHHHHHHHHHH..",
  ".HHHHHHHHHHHHHHHHHHHH.",
  ".HHHHSSHHHHHHHHSSHHHH.",
  ".HHHSSSSSSSSSSSSSSHHH.",
  ".HHSSSSSSSSSSSSSSSSHH.",
  ".HSSHHHHSSSSSSHHHHSSH.",
  ".SSSSSSSSSSSSSSSSSSSS.",
  ".SGGGGGGGGGGGGGGGGGGS.",
  ".SGWWWWWGSSSSGWWWWWGS.",
  "SSGWWWWWGSSSSGWWWWWGSS",
  ".SGWWWWWGSSSSGWWWWWGS.",
  ".SGGGGGGGSSSSGGGGGGGS.",
  ".SSSSSSSSSSSSSSSSSSSS.",
  ".HSBBBBBBBBBBBBBBBBSH.",
  "..BBBBBSSSSSSSSBBBBB..",
  "..BBBBBBBBBBBBBBBBBB..",
  "...BBBBBBBBBBBBBBBB...",
  ".....BBBBBBBBBBBB.....",
];

/** Lens interiors: rows 12–14, columns 3–7 (left) and 14–18 (right). */
const EYE_ROW = 12;
const EYE_L = 3;
const EYE_R = 14;
/** Mouth: rows 18–19, columns 7–14. */
const MOUTH_ROW = 18;
const MOUTH_COL = 7;

type Eye = [string, string, string];
type Mouth = [string, string];

const EYES = {
  open: ["WWWWW", "WWPPW", "WWWWW"],
  closed: ["WWWWW", "PPPPP", "WWWWW"],
  left: ["WWWWW", "PPWWW", "WWWWW"],
  right: ["WWWWW", "WWWPP", "WWWWW"],
  small: ["WWWWW", "WWPWW", "WWWWW"],
  x: ["PWWWP", "WWPWW", "PWWWP"],
  heart: ["RRWRR", "RRRRR", "WRRRW"],
  shades: ["PPPPP", "PAAPP", "PPPPP"],
  up: ["WWPPW", "WWWWW", "WWWWW"],
} satisfies Record<string, Eye>;

const MOUTHS = {
  smile: ["SBBBBBBS", "BSSSSSSB"],
  grin: ["WWWWWWWW", "BWWWWWWB"],
  open: ["BBSRRSBB", "BBSRRSBB"],
  tongue: ["WWWWWWWW", "BBBRRRBB"],
  flat: ["SSSSSSSS", "BBBBBBBB"],
  smirk: ["BBBBBBBS", "BSSSSSBB"],
} satisfies Record<string, Mouth>;

const mirror = (rows: Eye): Eye => rows.map((r) => [...r].reverse().join("")) as Eye;

type FaceSpec = {
  left: Eye;
  /** Defaults to a mirror of the left eye. */
  right?: Eye;
  mouth: Mouth;
  /** Raise the brows one row. */
  browsUp?: boolean;
};

const LETTER: Record<string, number> = { ".": 0, H: 1, G: 1, B: 1, P: 0, S: 2, A: 3, R: 4, W: 5 };

function build({ left, right = mirror(left), mouth, browsUp }: FaceSpec): Uint8Array {
  const rows = BASE.map((r) => [...r]);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 5; x++) {
      rows[EYE_ROW + y][EYE_L + x] = left[y][x];
      rows[EYE_ROW + y][EYE_R + x] = right[y][x];
    }
  }
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) rows[MOUTH_ROW + y][MOUTH_COL + x] = mouth[y][x];
  }
  if (mouth === MOUTHS.tongue) rows[20][10] = rows[20][11] = "R";
  if (browsUp) {
    rows[8] = [...rows[9]];
    rows[9] = [...".SSSSSSSSSSSSSSSSSSSS."];
  }
  return Uint8Array.from(rows.flat(), (c) => LETTER[c] ?? 0);
}

/** A red-and-white hypno spiral filling the face's circle. */
function spiral(): Uint8Array {
  const out = new Uint8Array(CRT_GRID * CRT_GRID);
  const c = (CRT_GRID - 1) / 2;
  for (let y = 0; y < CRT_GRID; y++) {
    for (let x = 0; x < CRT_GRID; x++) {
      const dx = x - c;
      const dy = y - c;
      const r = Math.hypot(dx, dy);
      if (r > c + 0.4) continue;
      const a = Math.atan2(dy, dx);
      const band = (r * 0.9 - (a / (Math.PI * 2)) * 2.7 + 10) % 2.7;
      out[y * CRT_GRID + x] = band < 1.1 ? 5 : 4;
    }
  }
  return out;
}

export const CRT_SPRITES = {
  rest: build({ left: EYES.open, mouth: MOUTHS.smile }),
  blink: build({ left: EYES.closed, mouth: MOUTHS.smile }),
  lookLeft: build({ left: EYES.left, right: EYES.left, mouth: MOUTHS.smile }),
  lookRight: build({ left: EYES.right, right: EYES.right, mouth: MOUTHS.smile }),
  grin: build({ left: EYES.open, mouth: MOUTHS.grin }),
  wink: build({ left: EYES.closed, right: mirror(EYES.open), mouth: MOUTHS.smirk }),
  surprised: build({ left: EYES.small, mouth: MOUTHS.open, browsUp: true }),
  tongue: build({ left: EYES.up, mouth: MOUTHS.tongue }),
  dizzy: build({ left: EYES.x, mouth: MOUTHS.flat }),
  love: build({ left: EYES.heart, mouth: MOUTHS.grin }),
  shades: build({ left: EYES.shades, right: EYES.shades, mouth: MOUTHS.smirk }),
  spiral: spiral(),
} as const;

export type CrtFrame = keyof typeof CRT_SPRITES;
