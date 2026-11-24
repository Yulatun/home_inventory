import { beforeEach, describe, expect, it, vi } from "vitest";
import { insertRoomFeature, saveFeaturePosition, wallLabel } from "@/lib/roomFeatures";
import { supabase } from "@/lib/supabase";
import { callArg, fakeQuery } from "@/test/supabaseMock";

const from = vi.mocked(supabase.from);

beforeEach(() => {
  from.mockReset();
});

describe("room features", () => {
  it("labels walls", () => {
    expect(wallLabel("left")).toBe("Left");
  });

  it("adds a new door or window in the middle of its wall", async () => {
    const query = fakeQuery();
    from.mockReturnValue(query as never);

    await insertRoomFeature("h1", "room1", "door", "top");

    expect(from).toHaveBeenCalledWith("room_features");
    expect(callArg(query, "insert")).toEqual({
      household_id: "h1",
      room_id: "room1",
      type: "door",
      wall: "top",
      position: 0.5,
    });
  });

  // Regression: see the same test for saveCanvasPosition.
  it("saves a position even when the caller doesn't await it", async () => {
    const query = fakeQuery();
    from.mockReturnValue(query as never);

    void saveFeaturePosition("f1", 0.25);

    await vi.waitFor(() => expect(query.executed).toBe(true));
    expect(callArg(query, "update")).toEqual({ position: 0.25 });
  });
});
