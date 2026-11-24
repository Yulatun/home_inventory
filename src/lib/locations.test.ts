import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UNIT_PRESETS,
  fetchPlanUnits,
  insertLocation,
  levelLabel,
  nextLevel,
  saveCanvasPosition,
  unitTypeLabel,
} from "@/lib/locations";
import { supabase } from "@/lib/supabase";
import { callArg, fakeQuery } from "@/test/supabaseMock";

const from = vi.mocked(supabase.from);

beforeEach(() => {
  from.mockReset();
});

describe("location helpers", () => {
  it("walks the room → unit → shelf → box hierarchy", () => {
    expect(nextLevel(null)).toBe("room");
    expect(nextLevel("room")).toBe("unit");
    expect(nextLevel("unit")).toBe("shelf");
    expect(nextLevel("shelf")).toBe("box");
    expect(nextLevel("box")).toBeNull();
  });

  it("labels levels and unit types", () => {
    expect(levelLabel("shelf")).toBe("Shelf");
    expect(unitTypeLabel("shelving_unit")).toBe("Shelving unit");
    // The auto-created "No Unit" has no furniture type to show.
    expect(unitTypeLabel("nounit")).toBeNull();
    expect(unitTypeLabel(null)).toBeNull();
  });

  it("offers every furniture type as a preset except 'other'", () => {
    expect(UNIT_PRESETS.map((type) => type.value)).not.toContain("other");
    expect(UNIT_PRESETS.length).toBeGreaterThan(0);
  });
});

describe("insertLocation", () => {
  it("adds a unit with its furniture type, scoped to the household", async () => {
    const query = fakeQuery({ data: { id: "u1", name: "Wardrobe" }, error: null });
    from.mockReturnValue(query as never);

    const { data } = await insertLocation("h1", "room1", "unit", "Wardrobe", "wardrobe");

    expect(from).toHaveBeenCalledWith("locations");
    expect(callArg(query, "insert")).toEqual({
      household_id: "h1",
      parent_id: "room1",
      level: "unit",
      name: "Wardrobe",
      unit_type: "wardrobe",
    });
    expect(data).toEqual({ id: "u1", name: "Wardrobe" });
  });

  it("never sends a unit_type for rooms, shelves or boxes", async () => {
    const query = fakeQuery();
    from.mockReturnValue(query as never);

    await insertLocation("h1", "unit1", "shelf", "Top Shelf", "Top Shelf");

    expect(callArg(query, "insert")).not.toHaveProperty("unit_type");
  });
});

describe("floor plan queries", () => {
  it("loads a room's furniture without its auto-created 'No Unit'", async () => {
    const query = fakeQuery({ data: [], error: null });
    from.mockReturnValue(query as never);

    await fetchPlanUnits("h1", "room1");

    expect(query.calls).toContainEqual({ method: "eq", args: ["household_id", "h1"] });
    expect(query.calls).toContainEqual({ method: "eq", args: ["parent_id", "room1"] });
    expect(query.calls).toContainEqual({ method: "neq", args: ["unit_type", "nounit"] });
  });

  // Regression: drags called this without awaiting, and a lazy Supabase query
  // that nobody awaits is never sent — so positions silently never saved.
  it("saves a position even when the caller doesn't await it", async () => {
    const query = fakeQuery();
    from.mockReturnValue(query as never);

    void saveCanvasPosition("room1", { x: 10, y: 20 });

    await vi.waitFor(() => expect(query.executed).toBe(true));
    expect(callArg(query, "update")).toEqual({ canvas_x: 10, canvas_y: 20 });
    expect(query.calls).toContainEqual({ method: "eq", args: ["id", "room1"] });
  });
});
