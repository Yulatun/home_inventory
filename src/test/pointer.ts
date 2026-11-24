import { act } from "@testing-library/react";

type Handlers = {
  onPointerDown: (event: React.PointerEvent) => void;
  onPointerMove: (event: React.PointerEvent) => void;
  onPointerUp: (event: React.PointerEvent) => void;
};

/** Just enough of a React PointerEvent for useDrag. */
function pointerEvent(x: number, y: number) {
  return {
    clientX: x,
    clientY: y,
    pointerId: 1,
    stopPropagation: () => {},
    target: { setPointerCapture: () => {} },
  } as unknown as React.PointerEvent;
}

/**
 * Presses at (0, 0), moves by (dx, dy) and releases — a tap if the distance
 * is under useDrag's threshold. `getHandlers` is read fresh at each step,
 * like React re-rendering the element between pointer events.
 */
export function drag(getHandlers: () => Handlers, dx: number, dy = 0) {
  act(() => getHandlers().onPointerDown(pointerEvent(0, 0)));
  act(() => getHandlers().onPointerMove(pointerEvent(dx, dy)));
  act(() => getHandlers().onPointerUp(pointerEvent(dx, dy)));
}

/** Presses and moves without releasing: a drag still in progress. */
export function startDrag(getHandlers: () => Handlers, dx: number, dy = 0) {
  act(() => getHandlers().onPointerDown(pointerEvent(0, 0)));
  act(() => getHandlers().onPointerMove(pointerEvent(dx, dy)));
}

export function release(getHandlers: () => Handlers) {
  act(() => getHandlers().onPointerUp(pointerEvent(0, 0)));
}
