import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NewUnit } from "@/components/NewUnit";
import { supabase } from "@/lib/supabase";
import { callArg, deferred, fakeQuery } from "@/test/supabaseMock";

const from = vi.mocked(supabase.from);
const OFFLINE = { error: { message: "TypeError: Failed to fetch" } };

/**
 * NewUnit sits inside the item form in the app, so render it inside one here
 * too — with a submit button like the real form, so Enter would submit it.
 */
function setup() {
  const onCreated = vi.fn();
  const onSubmitItem = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onSubmitItem}>
      <NewUnit householdId="h1" roomId="room1" onCreated={onCreated} />
      <button type="submit">Add item</button>
    </form>,
  );
  return { onCreated, onSubmitItem, user: userEvent.setup() };
}

async function openPanel(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "+ Add unit" }));
}

beforeEach(() => {
  from.mockReset();
});

describe("NewUnit", () => {
  it("stays collapsed until opened, so the form stays short", async () => {
    const { user } = setup();

    expect(screen.queryByPlaceholderText("Or type a unit name")).not.toBeInTheDocument();
    await openPanel(user);
    expect(screen.getByPlaceholderText("Or type a unit name")).toBeInTheDocument();
  });

  it("creates a furniture unit in the chosen room and closes", async () => {
    from.mockReturnValue(fakeQuery({ data: { id: "u1", name: "Wardrobe" }, error: null }) as never);
    const { user, onCreated } = setup();

    await openPanel(user);
    await user.click(screen.getByRole("button", { name: "+ Wardrobe" }));

    expect(onCreated).toHaveBeenCalledWith({ id: "u1", name: "Wardrobe" }, "room1");
    expect(screen.getByRole("button", { name: "+ Add unit" })).toBeInTheDocument();
  });

  it("adds a typed unit on Enter without submitting the item form", async () => {
    const query = fakeQuery({ data: { id: "u2", name: "Bookcase" }, error: null });
    from.mockReturnValue(query as never);
    const { user, onCreated, onSubmitItem } = setup();

    await openPanel(user);
    await user.type(screen.getByPlaceholderText("Or type a unit name"), "Bookcase{Enter}");

    expect(onSubmitItem).not.toHaveBeenCalled();
    expect(callArg(query, "insert")).toMatchObject({ name: "Bookcase", unit_type: "other" });
    expect(onCreated).toHaveBeenCalled();
  });

  it("creates only one unit when Enter is pressed twice quickly", async () => {
    const slowSave = deferred<{ data: unknown; error: null }>();
    from.mockReturnValue(fakeQuery(slowSave.promise) as never);
    const { user } = setup();

    await openPanel(user);
    await user.type(screen.getByPlaceholderText("Or type a unit name"), "Bookcase{Enter}{Enter}");

    expect(from).toHaveBeenCalledTimes(1);
  });

  it("keeps the typed name and explains when saving fails", async () => {
    from.mockReturnValue(fakeQuery(OFFLINE) as never);
    const { user, onCreated } = setup();

    await openPanel(user);
    await user.type(screen.getByPlaceholderText("Or type a unit name"), "Bookcase{Enter}");

    expect(onCreated).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText("Or type a unit name")).toHaveValue("Bookcase");
    expect(screen.getByText(/Can't reach the server/)).toBeInTheDocument();
  });

  it("clears the name and error on Cancel", async () => {
    from.mockReturnValue(fakeQuery(OFFLINE) as never);
    const { user } = setup();

    await openPanel(user);
    await user.type(screen.getByPlaceholderText("Or type a unit name"), "Bookcase{Enter}");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await openPanel(user);

    expect(screen.getByPlaceholderText("Or type a unit name")).toHaveValue("");
    expect(screen.queryByText(/Can't reach the server/)).not.toBeInTheDocument();
  });
});
