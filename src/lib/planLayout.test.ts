import { describe, expect, it } from "vitest";
import type { PlanLocation } from "@/lib/locations";
import { clampToPlan, initialLayout, nearestFreeSpot } from "@/lib/planLayout";

const SQUARE = { width: 0.2, height: 0.2 };

function card(id: string, canvas: { x: number; y: number } | null = null): PlanLocation {
  return {
    id,
    name: id,
    level: "room",
    unit_type: null,
    canvas_x: canvas?.x ?? null,
    canvas_y: canvas?.y ?? null,
  };
}

const closeTo = (point: { x: number; y: number }) => ({
  x: expect.closeTo(point.x, 5),
  y: expect.closeTo(point.y, 5),
});

describe("clampToPlan", () => {
  it("keeps the whole card inside the plan", () => {
    expect(clampToPlan({ x: -0.5, y: 2 }, SQUARE)).toEqual({ x: 0, y: 0.8 });
    expect(clampToPlan({ x: 0.3, y: 0.4 }, SQUARE)).toEqual({ x: 0.3, y: 0.4 });
  });
});

describe("nearestFreeSpot", () => {
  it("leaves a card where it was dropped when nothing is there", () => {
    expect(nearestFreeSpot({ x: 0.5, y: 0.5 }, SQUARE, [{ x: 0, y: 0 }])).toEqual({ x: 0.5, y: 0.5 });
  });

  it("allows cards to touch edge to edge", () => {
    expect(nearestFreeSpot({ x: 0.2, y: 0 }, SQUARE, [{ x: 0, y: 0 }])).toEqual({ x: 0.2, y: 0 });
  });

  it("slides a card dropped on another to the closest free spot", () => {
    // Dropped mostly over the card at (0.5, 0.5), a little to its right:
    // the shortest way out is to the right, next to it.
    const spot = nearestFreeSpot({ x: 0.55, y: 0.5 }, SQUARE, [{ x: 0.5, y: 0.5 }]);
    expect(spot).toEqual(closeTo({ x: 0.7, y: 0.5 }));
  });

  it("stays inside the plan while looking for space", () => {
    // Against the right edge, with the way down blocked too: right would be
    // closest, but it's off the plan, so it goes left.
    const blockers = [{ x: 0.75, y: 0 }, { x: 0.75, y: 0.2 }];
    const spot = nearestFreeSpot({ x: 0.8, y: 0 }, SQUARE, blockers);
    expect(spot).toEqual(closeTo({ x: 0.55, y: 0 }));
  });

  it("keeps the dropped spot when the plan is full", () => {
    const full = [0, 0.5].flatMap((x) => [0, 0.5].map((y) => ({ x, y })));
    const big = { width: 0.5, height: 0.5 };
    expect(nearestFreeSpot({ x: 0.1, y: 0.1 }, big, full)).toEqual({ x: 0.1, y: 0.1 });
  });
});

describe("initialLayout", () => {
  it("puts moved cards where they were saved", () => {
    const layout = initialLayout([card("a", { x: 0.4, y: 0.3 })], SQUARE);
    expect(layout.get("a")).toEqual({ x: 0.4, y: 0.3 });
  });

  it("pulls a saved card back inside the plan", () => {
    const layout = initialLayout([card("a", { x: 0.95, y: 0.1 })], SQUARE);
    expect(layout.get("a")).toEqual({ x: 0.8, y: 0.1 });
  });

  it("lines up never-moved cards in reading order", () => {
    const layout = initialLayout([card("a"), card("b")], SQUARE);
    expect(layout.get("a")).toEqual(closeTo({ x: 0.03, y: 0.03 }));
    expect(layout.get("b")).toEqual(closeTo({ x: 0.26, y: 0.03 })); // 0.03 + 0.2 + 0.03
  });

  it("skips grid slots a moved card already covers", () => {
    // "moved" sits on the first slot, so "new" takes the second one.
    const layout = initialLayout([card("new"), card("moved", { x: 0.05, y: 0.05 })], SQUARE);
    expect(layout.get("new")).toEqual(closeTo({ x: 0.26, y: 0.03 }));
  });
});
