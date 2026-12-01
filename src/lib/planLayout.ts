import type { PlanLocation } from "@/lib/locations";

/**
 * Floor plans are square, and everything on them is measured in fractions of
 * the plan's side (0–1), not pixels — so a layout arranged on a laptop looks
 * the same on a narrower phone. A point is a card's top-left corner.
 */
export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

/** Card sizes: at a 384px plan, rooms are 96×64px and units 64×64px. */
export const ROOM_CARD_SIZE: Size = { width: 1 / 4, height: 1 / 6 };
export const UNIT_CARD_SIZE: Size = { width: 1 / 6, height: 1 / 6 };

/** Space kept between cards placed automatically. */
const GAP = 0.03;
/** How finely `nearestFreeSpot` searches the plan: 1% of its side. */
const SEARCH_STEP = 0.01;

/** Keeps a card of `size` fully inside the plan. */
export function clampToPlan({ x, y }: Point, size: Size): Point {
  const clamp = (value: number, max: number) => Math.min(Math.max(0, value), max);
  return { x: clamp(x, 1 - size.width), y: clamp(y, 1 - size.height) };
}

/**
 * Whether two same-sized cards cover any of the same area. Touching is fine;
 * the epsilon keeps float noise (0.55 is 0.55000000000000004) from making two
 * touching cards count as overlapping.
 */
function overlaps(a: Point, b: Point, size: Size) {
  const EPSILON = 1e-9;
  return (
    Math.abs(a.x - b.x) < size.width - EPSILON && Math.abs(a.y - b.y) < size.height - EPSILON
  );
}

function isFree(spot: Point, size: Size, others: Point[]) {
  return !others.some((other) => overlaps(spot, other, size));
}

/** 0 to max in SEARCH_STEP steps (the epsilon stops 0.75 / 0.01 rounding down to 74). */
function steps(max: number) {
  const count = Math.floor(max / SEARCH_STEP + 1e-9) + 1;
  return Array.from({ length: count }, (_, i) => i * SEARCH_STEP);
}

/**
 * Where a card dropped at `spot` should land: right there if it's free,
 * otherwise the closest spot that doesn't cover any of `others`. A full plan
 * has no free spot, so the card stays where it was dropped.
 */
export function nearestFreeSpot(spot: Point, size: Size, others: Point[]): Point {
  if (isFree(spot, size, others)) return spot;
  let best: Point | null = null;
  let bestDistance = Infinity;
  for (const x of steps(1 - size.width)) {
    for (const y of steps(1 - size.height)) {
      const distance = Math.hypot(x - spot.x, y - spot.y);
      if (distance < bestDistance && isFree({ x, y }, size, others)) {
        best = { x, y };
        bestDistance = distance;
      }
    }
  }
  return best ?? spot;
}

/** Grid slots for cards that were never moved, in reading order. */
function gridSlots(size: Size): Point[] {
  const across = (cardSide: number) => Math.floor((1 - GAP) / (cardSide + GAP));
  const slots: Point[] = [];
  for (let row = 0; row < across(size.height); row++) {
    for (let col = 0; col < across(size.width); col++) {
      slots.push({ x: GAP + col * (size.width + GAP), y: GAP + row * (size.height + GAP) });
    }
  }
  return slots;
}

/**
 * Where each card starts: a moved card at its saved spot, and a card that was
 * never moved in the first free grid slot, so new cards don't land on top of
 * ones the user has already arranged.
 */
export function initialLayout(locations: PlanLocation[], size: Size): Map<string, Point> {
  const layout = new Map<string, Point>();
  for (const location of locations) {
    if (location.canvas_x !== null && location.canvas_y !== null) {
      layout.set(location.id, clampToPlan({ x: location.canvas_x, y: location.canvas_y }, size));
    }
  }
  const slots = gridSlots(size);
  for (const location of locations) {
    if (layout.has(location.id)) continue;
    const taken = [...layout.values()];
    const slot = slots.find((s) => isFree(s, size, taken));
    layout.set(location.id, slot ?? nearestFreeSpot({ x: GAP, y: GAP }, size, taken));
  }
  return layout;
}
