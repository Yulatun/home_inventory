import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSavedDrag } from "@/hooks/useSavedDrag";
import { deferred } from "@/test/supabaseMock";
import { drag, release, startDrag } from "@/test/pointer";

type SaveResult = { error: { message: string } | null };
const OK: SaveResult = { error: null };
const OFFLINE: SaveResult = { error: { message: "TypeError: Failed to fetch" } };

/**
 * A one-dimensional draggable starting at 0: dragging by dx moves it to
 * start + dx. Each call to `save` returns the next result from `results`.
 */
function setup(results: (SaveResult | Promise<SaveResult>)[]) {
  const save = vi.fn(() => Promise.resolve(results.shift() ?? OK));
  const onTap = vi.fn();
  const onSaveError = vi.fn();
  const { result } = renderHook(() =>
    useSavedDrag({
      initial: 0,
      measure: () => null,
      apply: (start: number, { dx }) => start + dx,
      save,
      onTap,
      onSaveError,
    }),
  );
  return {
    save,
    onTap,
    onSaveError,
    value: () => result.current.value,
    handlers: () => result.current.handlers,
  };
}

/** Lets pending saves come back. */
const settle = () => act(async () => {});

describe("useSavedDrag", () => {
  it("saves where the item was dropped", async () => {
    const item = setup([OK]);

    drag(item.handlers, 50);
    await settle();

    expect(item.save).toHaveBeenCalledWith(50);
    expect(item.value()).toBe(50);
    expect(item.onSaveError).toHaveBeenLastCalledWith("");
  });

  it("saves where `settle` moves the dropped item", async () => {
    const save = vi.fn(() => Promise.resolve(OK));
    const { result } = renderHook(() =>
      useSavedDrag({
        initial: 0,
        measure: () => null,
        apply: (start: number, { dx }) => start + dx,
        settle: (dropped) => dropped + 5, // e.g. nudged off another card
        save,
        onSaveError: () => {},
      }),
    );

    drag(() => result.current.handlers, 50);
    await settle();

    expect(save).toHaveBeenCalledWith(55);
    expect(result.current.value).toBe(55);
  });

  it("taps instead of saving when the pointer barely moved", () => {
    const item = setup([]);

    drag(item.handlers, 2);

    expect(item.onTap).toHaveBeenCalled();
    expect(item.save).not.toHaveBeenCalled();
  });

  it("puts the item back and explains when a save fails", async () => {
    const item = setup([OFFLINE]);

    drag(item.handlers, 50);
    await settle();

    expect(item.value()).toBe(0);
    expect(item.onSaveError).toHaveBeenLastCalledWith(
      "Can't reach the server. Check your internet connection and try again.",
    );
  });

  it("goes back to the last saved spot, not just the start of the failed drag", async () => {
    const item = setup([OK, OFFLINE]);

    drag(item.handlers, 50); // saved at 50
    await settle();
    drag(item.handlers, 30); // 50 → 80, fails
    await settle();

    expect(item.value()).toBe(50);
  });

  it("ignores a slow failure once a newer drag has saved", async () => {
    const slowFailure = deferred<SaveResult>();
    const item = setup([slowFailure.promise, OK]);

    drag(item.handlers, 50); // save 1 pending
    drag(item.handlers, 30); // save 2: 80, succeeds
    await settle();
    await act(async () => slowFailure.resolve(OFFLINE));

    expect(item.value()).toBe(80);
    expect(item.onSaveError).toHaveBeenLastCalledWith("");
  });

  it("remembers the newest confirmed spot even if an older save confirms later", async () => {
    const slowSuccess = deferred<SaveResult>();
    const item = setup([slowSuccess.promise, OK, OFFLINE]);

    drag(item.handlers, 50); // save 1 (to 50): slow
    drag(item.handlers, 30); // save 2 (to 80): confirmed
    await settle();
    await act(async () => slowSuccess.resolve(OK)); // save 1 confirms late
    drag(item.handlers, 10); // save 3 (to 90): fails
    await settle();

    expect(item.value()).toBe(80); // not 50
  });

  it("doesn't yank the item mid-drag, and puts it back if that drag was only a tap", async () => {
    const slowFailure = deferred<SaveResult>();
    const item = setup([slowFailure.promise]);

    drag(item.handlers, 50); // save pending
    startDrag(item.handlers, 1); // finger down again, barely moving
    await act(async () => slowFailure.resolve(OFFLINE));

    expect(item.value()).toBe(51); // still under the finger
    release(item.handlers);
    expect(item.value()).toBe(0); // the tap ends: back to the last saved spot
  });

  it("still reports a failure that comes back after a tap", async () => {
    const slowFailure = deferred<SaveResult>();
    const item = setup([slowFailure.promise]);

    drag(item.handlers, 50);
    drag(item.handlers, 1); // a tap: must not cancel the pending save's report
    await act(async () => slowFailure.resolve(OFFLINE));

    expect(item.value()).toBe(0);
    expect(item.onSaveError).toHaveBeenLastCalledWith(expect.stringMatching(/Can't reach/));
  });
});
