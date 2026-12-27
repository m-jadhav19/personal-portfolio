/**
 * The two dogs you can run with, drawn from Mandar's own.
 *
 * On top of `#` ink, `o` paper and `.` transparent, dogs use the coat colors
 * in `COAT`, plus `s` (sheen on black fur) and `g` (speckles on white fur),
 * which are mixed from ink and paper.
 */
import { sprite, type Sprite, type SpriteRows } from "./sprites";

export type DogId = "black" | "brown";

export type Dog = {
  id: DogId;
  /** Tells the two apart in the picker. */
  description: string;
  /** Rim that lifts the coat off the town. */
  outline: "ink" | "paper";
  run: readonly Sprite[];
  leap: Sprite;
  low: readonly Sprite[];
  sit: Sprite;
};

/** Coat and eye colors that stay the same in every theme. */
export const COAT = {
  b: [166, 92, 46],
  d: [72, 44, 36],
  a: [226, 148, 56],
} as const;

/** Legs are shared: `n` is the near pair and `f` the far pair. */
const LEGS_REACH: SpriteRows = [
  "...nnnn.........nnnnn...........",
  "..nnnff..........ffnnnn.........",
  ".nnnff............ffnnn.........",
  "nnn.................nnnn........",
  "nn....................nn........",
  "................................",
];

const LEGS_PLANT: SpriteRows = [
  "....nnn.........nnn.............",
  "....nnnff.......nnnff...........",
  "....nn.ff.......nn.ff...........",
  "....nn..ff......nn..ff..........",
  "....nn..ff......nn..ff..........",
  "....nnn.........nnn.............",
];

const LEGS_GATHER: SpriteRows = [
  ".....nnnn.....nnnn..............",
  "......nnnff.ffnnn...............",
  ".......nnnfffnnn................",
  ".........nn.nn..................",
  ".........nnn.nnn................",
  "................................",
];

const LOW_LEGS_REACH: SpriteRows = [
  "...nnnn.......nnnnn.............",
  "..nnnff.......ffnnnn............",
  "................................",
];

const LOW_LEGS_GATHER: SpriteRows = [
  ".....nnnff.ffnnn................",
  "......nnn..nnn..................",
  ".......nn..nn...................",
];

type DogArt = Pick<Dog, "id" | "description" | "outline"> & {
  near: string;
  far: string;
  body: SpriteRows;
  /** The body again with the tail lower, for the wag. */
  wag: SpriteRows;
  low: SpriteRows;
  sit: SpriteRows;
};

function buildDog({ near, far, body, wag, low, sit, ...dog }: DogArt): Dog {
  const pose = (top: SpriteRows, legs: SpriteRows) =>
    sprite([
      ...top,
      ...legs.map((row) => row.replaceAll("n", near).replaceAll("f", far)),
    ]);
  return {
    ...dog,
    // The reach and gather frames leave the ground by a pixel.
    run: [
      pose(body, LEGS_REACH),
      pose(wag, LEGS_PLANT),
      pose(wag, LEGS_GATHER),
      pose(body, LEGS_PLANT),
    ],
    leap: pose(body, LEGS_REACH),
    low: [pose(low, LOW_LEGS_REACH), pose(low, LOW_LEGS_GATHER)],
    sit: sprite(sit),
  };
}

const BLACK = buildDog({
  id: "black",
  description: "Black dog with a white chest",
  outline: "paper",
  near: "#",
  far: "s",
  body: [
    "....................######......",
    "...................#########....",
    "##.................##s##aa###...",
    "##................###s##a####...",
    "##................###s##########",
    ".##...............###s#########s",
    ".##...............###s####ssss..",
    "..##..............####s####.....",
    "...#################s####.......",
    "...###################oo#.......",
    "...##################ooo#.......",
    "...##################ooo#.......",
    "...##################oo#........",
    "....#####...##########..........",
  ],
  wag: [
    "....................######......",
    "...................#########....",
    "...................##s##aa###...",
    "##................###s##a####...",
    "###...............###s##########",
    ".##...............###s#########s",
    ".##...............###s####ssss..",
    "..##..............####s####.....",
    "...#################s####.......",
    "...###################oo#.......",
    "...##################ooo#.......",
    "...##################ooo#.......",
    "...##################oo#........",
    "....#####...##########..........",
  ],
  low: [
    "....................######......",
    "##.................##s##aa##....",
    "##.................##s##a####...",
    ".##...###############s##########",
    "..###################s#########s",
    "..####################s##ssss...",
    "..####################s###......",
    "...################oo##.........",
    "....##############oo#...........",
  ],
  sit: [
    "....................######......",
    "...................#########....",
    "...................##s##aa###...",
    "...................##s##a####...",
    "..................###s##########",
    "..................###s#########s",
    "..................###s####ssss..",
    "..................####s####.....",
    "..................####s###......",
    ".................######oo#......",
    "................#######ooo#.....",
    "...............########ooo#.....",
    "..............#########ooo#.....",
    ".............##########oo##.....",
    "............############o#......",
    "............####s####.###.......",
    "##.........####s#####.###.......",
    ".##.......####s######.###.......",
    "..###################.###.......",
    "....#################.####......",
  ],
});

const BROWN = buildDog({
  id: "brown",
  description: "White dog with a brown head and tail",
  outline: "ink",
  near: "o",
  far: "g",
  body: [
    "oo..................##..........",
    "obbb...............d###bbb......",
    "obbbb..............ddd#bbboo....",
    ".bbbb..............dddbbbbboo...",
    "..bbb..............bbbbb#bbbo...",
    "..bbb..............bbbbb#bddd...",
    "..bbb..............bbbbbbddddd##",
    "...bb..............obbbbooodddd#",
    "...oooooooooooooooooobboooooo...",
    "...oooogooooooooooooooooo.......",
    "...oooooooogoooooooooooo........",
    "...ooogoooooooooogooooo.........",
    "...oooooooooooooooooooo.........",
    "....ooooo...oooooooooo..........",
  ],
  wag: [
    "....................##..........",
    "oo.................d###bbb......",
    "obbb...............ddd#bbboo....",
    "obbbb..............dddbbbbboo...",
    ".bbbb..............bbbbb#bbbo...",
    "..bbb..............bbbbb#bddd...",
    "..bbb..............bbbbbbddddd##",
    "...bb..............obbbbooodddd#",
    "...oooooooooooooooooobboooooo...",
    "...oooogooooooooooooooooo.......",
    "...oooooooogoooooooooooo........",
    "...ooogoooooooooogooooo.........",
    "...oooooooooooooooooooo.........",
    "....ooooo...oooooooooo..........",
  ],
  low: [
    "....................##.bbb......",
    "oo.................d###bbboo....",
    "obbb...............dddbb#bbo....",
    ".bbbbbooooooooooooobbbbb#bddd...",
    "..bboooooooooooooooobbbbbdddd##.",
    "..oooooogooooooooooobbbooodddd#.",
    "..oooooooooogoooooooooooooo.....",
    "...ooogoooooooooooooooo.........",
    "....ooooooooooooooooo...........",
  ],
  sit: [
    "....................##..........",
    "...................d###bbb......",
    "...................ddd#bbboo....",
    "...................dddbbbbboo...",
    "...................bbbbb#bbbo...",
    "...................bbbbb#bddd...",
    "...................bbbbbbddddd##",
    "...................obbbbooodddd#",
    "..................ooobboooooo...",
    ".................ooooooooo......",
    "................ooooooooooo.....",
    "...............ooogooooooooo....",
    "..............oooooooooogooo....",
    ".............ooooogooooooooo....",
    "oo..........oooooooooooooo......",
    "obbb........oooogoooo.ooo.......",
    "obbbb......oooogooooo.ooo.......",
    ".bbbbb....oooogoooooo.ogo.......",
    "...bbbooooooooooooooo.ooo.......",
    ".....oooooooooooooooo.oooo......",
  ],
});

export const DOGS: Record<DogId, Dog> = { black: BLACK, brown: BROWN };
export const DOG_IDS: readonly DogId[] = ["black", "brown"];

/** Both dogs share one size, so neither has an edge in the game. */
export const DOG_WIDTH = BLACK.run[0].width;
export const DOG_HEIGHT = BLACK.run[0].height;
