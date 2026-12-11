import { PREFECTURE_IDS_BY_REGION_ID } from "@/app/utils/pokefutaGrouping";

export type Coords = [number, number];
export type Bounds = [Coords, Coords];
export const JAPAN_BOUNDS: Bounds = [[122.7, 24.0], [146.0, 45.7]];
export const MIYAZAKI_BOUNDS: Bounds = [[130.55, 31.32], [131.93, 32.91]];
export const REGION_ANCHORS: Record<number, Coords> = {
  1: [142.15, 42.5], 2: [140.05, 36.55], 3: [137.65, 37.3],
  4: [135.45, 34.35], 5: [133.12, 34.65], 6: [130.4, 30.9],
};
// Approximate label anchors only. Never used as installation pin coordinates.
export const PREF_ANCHORS: Record<number, Coords> = {
  1:[143,43.3],2:[140.75,40.8],3:[141.5,39.65],4:[140.95,38.47],5:[140.38,39.7],
  6:[140.07,38.5],7:[140.22,37.45],8:[140.35,36.23],9:[139.82,36.68],10:[139.28,35.98],
  11:[140.25,35.5],12:[139.44,35.65],13:[139.36,35.4],14:[138.98,36.52],15:[138.92,37.57],
  16:[137.2,36.64],17:[136.8,36.93],18:[136.23,35.98],19:[137.05,35.8],20:[138.25,35.06],
  21:[137.14,35.03],22:[138.63,35.65],23:[138.06,36.12],24:[136.42,34.52],25:[136.16,35.19],
  26:[135.46,35.25],27:[135.5,34.58],28:[134.83,35.06],29:[135.84,34.32],30:[135.42,33.99],
  31:[133.86,35.39],32:[132.64,35.12],33:[133.87,34.99],34:[131.57,34.26],35:[134.23,33.95],
  36:[134.03,34.29],37:[132.82,33.78],38:[133.42,33.5],39:[132.78,34.61],40:[130.66,33.55],
  41:[130.13,33.27],42:[129.58,32.99],43:[131.29,32.03],44:[130.57,31.41],45:[127.87,26.47],
  46:[130.74,32.54],47:[131.42,33.19],
};

export function pointBounds(points: Coords[], padding = 0.35): Bounds {
  return [
    [Math.min(...points.map(p => p[0])) - padding, Math.min(...points.map(p => p[1])) - padding],
    [Math.max(...points.map(p => p[0])) + padding, Math.max(...points.map(p => p[1])) + padding],
  ];
}

export function regionBounds(id: number): Bounds {
  if (id === 6) return [[122.9, 24.0], [132.2, 34.35]];
  if (id === 1) return [[138.7, 36.75], [146, 45.7]];
  return pointBounds(PREFECTURE_IDS_BY_REGION_ID[id].map(pid => PREF_ANCHORS[pid]), 0.6);
}
