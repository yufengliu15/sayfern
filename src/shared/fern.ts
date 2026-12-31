// Geometry of the fern (Today, session wrap-up, the share image): one leaf per pattern the learner
// uses on their own. Pure, so the React component and the share image draw the same plant.

/** Leaves on one frond, and fronds on one plant. A full plant is counted as a "full fern" and a new one starts. */
export const FROND_LEAVES = 16;
export const PLANT_FRONDS = 7;
export const PLANT_LEAVES = FROND_LEAVES * PLANT_FRONDS;

export const FERN_BOX = { width: 200, height: 172 };
const BASE = { x: 100, y: 166 };
/** Frond angles from vertical, in the order fronds grow: the middle one first, then outward. */
const ANGLES = [0, -24, 24, -47, 47, -68, 68];

export interface FernLeaf {
  /** SVG path of the leaf. */
  d: string;
  /** One of the newest leaves (grown in this session or this week). */
  fresh: boolean;
}

export interface FernShape {
  /** Stems, one per frond that has started. */
  stems: string[];
  leaves: FernLeaf[];
  /** Where the next leaf will grow (a bud), when the plant is not full. */
  bud?: { x: number; y: number };
  /** Plants already filled (PLANT_LEAVES leaves each). */
  fullPlants: number;
}

const r = (n: number) => Math.round(n * 10) / 10;

/** A point on frond `f` at `t` (0 base, 1 tip) and the stem's direction there. The stem bends outward as it rises. */
function onFrond(f: number, t: number): { x: number; y: number; dir: number } {
  const a0 = (ANGLES[f] * Math.PI) / 180;
  const length = 150 - Math.abs(ANGLES[f]) * 0.75;
  // Integrate a direction that turns from 0.55·a0 to 1.3·a0 along the stem.
  const steps = 12;
  let x = BASE.x;
  let y = BASE.y;
  let dir = a0 * 0.55;
  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps;
    if (u > t) break;
    dir = a0 * (0.55 + 0.75 * u);
    const step = (length / steps) * Math.min(1, (t - i / steps) * steps);
    x += Math.sin(dir) * step;
    y -= Math.cos(dir) * step;
  }
  return { x, y, dir };
}

/** Position along the frond of leaf pair `pair` (0 is the lowest). */
const pairT = (pair: number) => 0.2 + (0.76 * pair) / (FROND_LEAVES / 2 - 1);

function leafPath(f: number, slot: number): string {
  const pair = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const p = onFrond(f, pairT(pair));
  const size = 24 * (1 - 0.6 * (pair / (FROND_LEAVES / 2)));
  // Leaves point outward and a little toward the tip.
  const a = p.dir + side * 1.12;
  const tip = { x: p.x + Math.sin(a) * size, y: p.y - Math.cos(a) * size };
  const mid = { x: (p.x + tip.x) / 2, y: (p.y + tip.y) / 2 };
  const w = size * 0.34;
  const n = { x: Math.cos(a) * w, y: Math.sin(a) * w };
  return `M${r(p.x)} ${r(p.y)}Q${r(mid.x + n.x)} ${r(mid.y + n.y)} ${r(tip.x)} ${r(tip.y)}Q${r(mid.x - n.x)} ${r(mid.y - n.y)} ${r(p.x)} ${r(p.y)}Z`;
}

function stemPath(f: number, upTo: number): string {
  const pts: string[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const p = onFrond(f, (upTo * i) / n);
    pts.push(`${i === 0 ? "M" : "L"}${r(p.x)} ${r(p.y)}`);
  }
  return pts.join("");
}

/**
 * The plant for `own` leaves, the newest `fresh` of them marked. A plant that is exactly full is shown
 * full (not as an empty new one).
 */
export function fernShape(own: number, fresh = 0): FernShape {
  const total = Math.max(0, Math.floor(own));
  let fullPlants = Math.floor(total / PLANT_LEAVES);
  let onPlant = total % PLANT_LEAVES;
  if (total > 0 && onPlant === 0) {
    fullPlants--;
    onPlant = PLANT_LEAVES;
  }
  const leaves: FernLeaf[] = [];
  const stems: string[] = [];
  const fronds = Math.ceil(onPlant / FROND_LEAVES);
  for (let f = 0; f < fronds; f++) {
    const count = Math.min(FROND_LEAVES, onPlant - f * FROND_LEAVES);
    const topPair = Math.floor((count - 1) / 2);
    stems.push(stemPath(f, Math.min(1, pairT(topPair) + 0.07)));
    for (let s = 0; s < count; s++) leaves.push({ d: leafPath(f, s), fresh: f * FROND_LEAVES + s >= onPlant - fresh });
  }
  const shape: FernShape = { stems, leaves, fullPlants };
  if (onPlant < PLANT_LEAVES) {
    const f = Math.floor(onPlant / FROND_LEAVES);
    const slot = onPlant % FROND_LEAVES;
    const p = onFrond(f, pairT(Math.floor(slot / 2)));
    // A frond that has not started yet shows as a short sprout with the bud on top.
    if (slot === 0) stems.push(stemPath(f, pairT(0)));
    shape.bud = { x: r(p.x), y: r(p.y) };
  }
  return shape;
}

/** The plant as a standalone SVG fragment (for the share image), in FERN_BOX coordinates. */
export function fernSvg(own: number, fresh: number, colors: { stem: string; leaf: string; fresh: string }): string {
  const s = fernShape(own, fresh);
  return [
    ...s.stems.map((d) => `<path d="${d}" fill="none" stroke="${colors.stem}" stroke-width="1.6" stroke-linecap="round"/>`),
    ...s.leaves.map((l) => `<path d="${l.d}" fill="${l.fresh ? colors.fresh : colors.leaf}"/>`),
    ...(s.bud ? [`<circle cx="${s.bud.x}" cy="${s.bud.y}" r="2.6" fill="none" stroke="${colors.fresh}" stroke-width="1.4"/>`] : []),
  ].join("");
}
