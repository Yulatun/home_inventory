import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDrag } from "@/hooks/useDrag";
import { drag } from "@/test/pointer";

function setup() {
  const start = vi.fn(() => "origin");
  const move = vi.fn();
  const end = vi.fn();
  const { result } = renderHook(() => useDrag({ start, move, end }));
  return { start, move, end, handlers: () => result.current.handlers };
}

describe("useDrag", () => {
  it("reports a real drag with its distance and origin", () => {
    const { move, end, handlers } = setup();

    drag(handlers, 30, 10);

    expect(move).toHaveBeenLastCalledWith({ dx: 30, dy: 10 }, "origin");
    expect(end).toHaveBeenCalledWith(true, "origin");
  });

  it("treats a tiny movement as a tap, so the item can open", () => {
    const { end, handlers } = setup();

    drag(handlers, 3, 2);

    expect(end).toHaveBeenCalledWith(false, "origin");
  });

  it("ignores pointer moves when no drag has started", () => {
    const { move, handlers } = setup();

    handlers().onPointerMove({ clientX: 50, clientY: 50 } as React.PointerEvent);

    expect(move).not.toHaveBeenCalled();
  });
});
