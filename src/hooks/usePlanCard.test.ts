import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePlanCard } from "@/hooks/usePlanCard";
import type { PlanLocation } from "@/lib/locations";
import { supabase } from "@/lib/supabase";
import { drag } from "@/test/pointer";
import { callArg, fakeQuery } from "@/test/supabaseMock";

const SIZE = { width: 64, height: 64 };

function room(canvas: { x: number; y: number } | null): PlanLocation {
  return {
    id: "room1",
    name: "Kitchen",
    level: "room",
    unit_type: null,
    canvas_x: canvas?.x ?? null,
    canvas_y: canvas?.y ?? null,
  };
}

/** A 300×300 plan for the card to move in. */
function planContainer() {
  const element = document.createElement("div");
  element.getBoundingClientRect = () => ({ width: 300, height: 300 }) as DOMRect;
  return { current: element };
}

function setup(location: PlanLocation, index = 0) {
  const onOpen = vi.fn();
  const { result } = renderHook(() =>
    usePlanCard({
      location,
      index,
      size: SIZE,
      containerRef: planContainer(),
      onOpen,
      onSaveError: () => {},
    }),
  );
  return { onOpen, pos: () => result.current.pos, handlers: () => result.current.handlers };
}

beforeEach(() => {
  vi.mocked(supabase.from).mockReturnValue(fakeQuery() as never);
});

describe("usePlanCard", () => {
  it("places cards that were never moved on a 3-column grid", () => {
    expect(setup(room(null), 0).pos()).toEqual({ x: 12, y: 12 });
    expect(setup(room(null), 1).pos()).toEqual({ x: 88, y: 12 }); // 12 + 64 + 12
    expect(setup(room(null), 3).pos()).toEqual({ x: 12, y: 88 }); // next row
  });

  it("starts from the saved position when there is one", () => {
    expect(setup(room({ x: 100, y: 40 })).pos()).toEqual({ x: 100, y: 40 });
  });

  it("keeps the card inside the plan and saves where it stopped", async () => {
    const query = fakeQuery();
    vi.mocked(supabase.from).mockReturnValue(query as never);
    const card = setup(room({ x: 100, y: 100 }));

    drag(card.handlers, 1000, -1000);
    await act(async () => {});

    expect(card.pos()).toEqual({ x: 300 - 64, y: 0 });
    expect(callArg(query, "update")).toEqual({ canvas_x: 300 - 64, canvas_y: 0 });
    expect(query.calls).toContainEqual({ method: "eq", args: ["id", "room1"] });
  });

  it("opens the room on a tap", () => {
    const card = setup(room(null));

    drag(card.handlers, 1);

    expect(card.onOpen).toHaveBeenCalled();
  });
});
