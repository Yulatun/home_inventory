import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePlanCard } from "@/hooks/usePlanCard";
import type { Point } from "@/lib/planLayout";
import { supabase } from "@/lib/supabase";
import { drag } from "@/test/pointer";
import { callArg, fakeQuery } from "@/test/supabaseMock";

const SIZE = { width: 0.2, height: 0.2 };

/** A 300×300px plan for the card to move in. */
function planContainer() {
  const element = document.createElement("div");
  element.getBoundingClientRect = () => ({ width: 300, height: 300 }) as DOMRect;
  return { current: element };
}

/** Renders the card "room1" on a plan where `layout` says where every card is. */
function setup(layout: Map<string, Point>) {
  const onOpen = vi.fn();
  const { result } = renderHook(() =>
    usePlanCard({
      id: "room1",
      size: SIZE,
      layout: { current: layout },
      containerRef: planContainer(),
      onOpen,
      onSaveError: () => {},
    }),
  );
  return {
    onOpen,
    pos: () => result.current.pos,
    style: () => result.current.style,
    handlers: () => result.current.handlers,
  };
}

beforeEach(() => {
  vi.mocked(supabase.from).mockReturnValue(fakeQuery() as never);
});

describe("usePlanCard", () => {
  it("draws the card in percent of the plan, so it scales with the screen", () => {
    const card = setup(new Map([["room1", { x: 0.25, y: 0.5 }]]));

    expect(card.style()).toEqual({ left: "25%", top: "50%", width: "20%", height: "20%" });
  });

  it("turns the drag distance into a fraction of the plan and saves it", async () => {
    const query = fakeQuery();
    vi.mocked(supabase.from).mockReturnValue(query as never);
    const card = setup(new Map([["room1", { x: 0, y: 0 }]]));

    drag(card.handlers, 150, 30); // half the 300px plan across, a tenth down
    await act(async () => {});

    expect(card.pos()).toEqual({ x: 0.5, y: 0.1 });
    expect(callArg(query, "update")).toEqual({ canvas_x: 0.5, canvas_y: 0.1 });
    expect(query.calls).toContainEqual({ method: "eq", args: ["id", "room1"] });
  });

  it("keeps the card inside the plan", async () => {
    const card = setup(new Map([["room1", { x: 0.5, y: 0.5 }]]));

    drag(card.handlers, 1000, -1000);
    await act(async () => {});

    expect(card.pos()).toEqual({ x: 0.8, y: 0 });
  });

  it("slides off another card it was dropped on, and saves where it ends up", async () => {
    const query = fakeQuery();
    vi.mocked(supabase.from).mockReturnValue(query as never);
    const layout = new Map([
      ["room1", { x: 0, y: 0 }],
      ["kitchen", { x: 0.5, y: 0.5 }],
    ]);
    const card = setup(layout);

    drag(card.handlers, 165, 150); // onto the kitchen, a little right of it
    await act(async () => {});

    expect(card.pos().x).toBeCloseTo(0.7);
    expect(card.pos().y).toBeCloseTo(0.5);
    expect(callArg(query, "update")).toEqual({ canvas_x: card.pos().x, canvas_y: card.pos().y });
    expect(layout.get("room1")).toEqual(card.pos()); // other cards see the new spot
  });

  it("opens the room on a tap", () => {
    const card = setup(new Map([["room1", { x: 0, y: 0 }]]));

    drag(card.handlers, 1);

    expect(card.onOpen).toHaveBeenCalled();
  });
});
