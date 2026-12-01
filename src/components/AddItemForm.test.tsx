import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddItemForm } from "@/components/AddItemForm";
import { supabase } from "@/lib/supabase";
import { photoFile, stubImageEncoding } from "@/test/canvas";
import { type FakeQuery, callArg, fakeQuery, fakeStorage } from "@/test/supabaseMock";

// The real picker takes a tap per level (room → unit → shelf) and has its own
// tests; here a single button picks a shelf.
vi.mock("@/components/LocationPicker", () => ({
  LocationPicker: ({ onChange }: { onChange: (id: string) => void }) => (
    <button type="button" onClick={() => onChange("shelf1")}>
      Pick shelf
    </button>
  ),
}));

const OFFLINE = { error: { message: "TypeError: Failed to fetch" } };

let bucket: ReturnType<typeof fakeStorage>;
let itemInsert: FakeQuery;

/** Categories load empty; the item insert returns `result`. */
function answerQueries(result: { error: { message: string } | null } = { error: null }) {
  itemInsert = fakeQuery(result);
  vi.mocked(supabase.from).mockImplementation(
    (table: string) => (table === "items" ? itemInsert : fakeQuery({ data: [], error: null })) as never,
  );
}

/** Fills in an item with a photo and submits it. */
async function addItemWithPhoto() {
  const onCreated = vi.fn();
  const user = userEvent.setup();
  render(<AddItemForm householdId="h1" userId="u1" onCreated={onCreated} />);
  await user.type(screen.getByPlaceholderText("Item name"), "Tent");
  await user.click(screen.getByRole("button", { name: "Pick shelf" }));
  await user.upload(screen.getByLabelText("Photo"), photoFile());
  await user.click(screen.getByRole("button", { name: "Add item" }));
  return { onCreated };
}

beforeEach(() => {
  stubImageEncoding();
  bucket = fakeStorage();
  vi.mocked(supabase.storage.from).mockReturnValue(bucket as never);
  answerQueries();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AddItemForm photo", () => {
  it("saves the item with its uploaded photo, then clears the photo for the next item", async () => {
    const { onCreated } = await addItemWithPhoto();

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const [uploadedPath] = bucket.upload.mock.calls[0] as unknown as [string];
    expect(callArg(itemInsert, "insert")).toMatchObject({
      name: "Tent",
      location_id: "shelf1",
      photo_url: uploadedPath,
    });
    expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument();
  });

  it("removes the uploaded photo when the item can't be saved", async () => {
    answerQueries(OFFLINE);
    const { onCreated } = await addItemWithPhoto();

    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument();
    const [uploadedPath] = bucket.upload.mock.calls[0] as unknown as [string];
    expect(bucket.remove).toHaveBeenCalledWith([uploadedPath]);
    expect(onCreated).not.toHaveBeenCalled();
    // The photo stays picked, so trying again doesn't mean picking it again.
    expect(screen.getByRole("button", { name: "Change photo" })).toBeInTheDocument();
  });
});
