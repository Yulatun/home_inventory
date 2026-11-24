import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PresetChips } from "@/components/PresetChips";
import { deferred } from "@/test/supabaseMock";

const PRESETS = [
  { value: "Top Shelf", label: "Top Shelf" },
  { value: "Bottom Shelf", label: "Bottom Shelf" },
];

function setup(create: () => PromiseLike<{ error: { message: string; code?: string } | null }>) {
  const onCreated = vi.fn();
  render(
    <PresetChips
      title="Quick add a shelf:"
      presets={PRESETS}
      create={create}
      duplicateMessage='This unit already has a "No Shelf".'
      onCreated={onCreated}
    />,
  );
  return { onCreated, user: userEvent.setup() };
}

describe("PresetChips", () => {
  it("creates the tapped preset", async () => {
    const create = vi.fn(() => Promise.resolve({ error: null }));
    const { user, onCreated } = setup(create);

    await user.click(screen.getByRole("button", { name: "Bottom Shelf" }));

    expect(create).toHaveBeenCalledWith(PRESETS[1]);
    expect(onCreated).toHaveBeenCalled();
  });

  it("shows Adding... on the chip while it saves", async () => {
    const save = deferred<{ error: null }>();
    const { user } = setup(() => save.promise);

    await user.click(screen.getByRole("button", { name: "Top Shelf" }));

    expect(screen.getByRole("button", { name: "Adding..." })).toBeDisabled();
  });

  it("uses this level's wording for a duplicate", async () => {
    const { user, onCreated } = setup(() =>
      Promise.resolve({ error: { message: "duplicate key", code: "23505" } }),
    );

    await user.click(screen.getByRole("button", { name: "Top Shelf" }));

    expect(screen.getByText('This unit already has a "No Shelf".')).toBeInTheDocument();
    expect(onCreated).not.toHaveBeenCalled();
  });
});
