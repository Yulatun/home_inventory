import type { Session } from "@supabase/supabase-js";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { HouseholdProvider } from "@/context/household";
import { supabase } from "@/lib/supabase";
import { HomeScreen } from "@/screens/HomeScreen";
import { type FakeQuery, fakeQuery } from "@/test/supabaseMock";

const session = { user: { email: "me@example.com" } } as Session;

function row(id: string, name: string, level: string, unit_type: string | null = null) {
  return { id, name, level, unit_type, canvas_x: null, canvas_y: null };
}

/**
 * Answers each `locations` query in turn with the next list (no doors or
 * windows), and returns those queries so a test can check what they asked for.
 */
function answerLocations(...lists: unknown[][]) {
  const queue = [...lists];
  const locationQueries: FakeQuery[] = [];
  vi.mocked(supabase.from).mockImplementation((table: string) => {
    if (table !== "locations") return fakeQuery({ data: [], error: null }) as never;
    const query = fakeQuery({ data: queue.shift() ?? [], error: null });
    locationQueries.push(query);
    return query as never;
  });
  return locationQueries;
}

/** A tap on a floor-plan card: press and release without moving. */
function tap(element: HTMLElement) {
  fireEvent.pointerDown(element);
  fireEvent.pointerUp(element);
}

beforeAll(() => {
  // jsdom doesn't implement pointer capture, which useDrag calls on press.
  HTMLElement.prototype.setPointerCapture = () => {};
});

let locationQueries: FakeQuery[];

beforeEach(() => {
  locationQueries = answerLocations(
    [row("room1", "Bedroom", "room")], // the apartment plan
    [row("unit1", "Wardrobe", "unit", "wardrobe")], // the bedroom's furniture
    [row("shelf1", "Top shelf", "shelf")], // the wardrobe's shelves
  );
  render(
    <HouseholdProvider household={{ id: "h1", name: "Home" }}>
      <HomeScreen session={session} />
    </HouseholdProvider>,
  );
});

describe("HomeScreen", () => {
  it("goes from a room's plan into a unit's shelves, and back", async () => {
    tap(await screen.findByText("Bedroom"));
    tap(await screen.findByText("Wardrobe"));

    expect(await screen.findByText("Top shelf")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Wardrobe" })).toBeInTheDocument();
    const shelvesQuery = locationQueries[2];
    expect(shelvesQuery.calls).toContainEqual({ method: "eq", args: ["parent_id", "unit1"] });
    expect(shelvesQuery.calls).toContainEqual({ method: "eq", args: ["household_id", "h1"] });

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Bedroom" })).toBeInTheDocument();
  });
});
