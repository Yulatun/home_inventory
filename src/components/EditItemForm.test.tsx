import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditItemForm } from "@/components/EditItemForm";
import type { ItemRow } from "@/lib/items";
import { supabase } from "@/lib/supabase";
import { photoFile, stubImageEncoding } from "@/test/canvas";
import { type FakeQuery, callArg, fakeQuery, fakeStorage } from "@/test/supabaseMock";

const OFFLINE = { error: { message: "TypeError: Failed to fetch" } };

const item: ItemRow = {
  id: "item1",
  name: "Hiking boots",
  quantity: 1,
  photo_url: "h1/old.webp",
  locations: { name: "Top shelf" },
  categories: null,
};

let bucket: ReturnType<typeof fakeStorage>;
let itemUpdate: FakeQuery;

/** The location and category pickers load empty lists; the item save returns `result`. */
function answerQueries(result: { error: { message: string } | null } = { error: null }) {
  itemUpdate = fakeQuery(result);
  vi.mocked(supabase.from).mockImplementation(
    (table: string) => (table === "items" ? itemUpdate : fakeQuery({ data: [], error: null })) as never,
  );
}

function setup() {
  const onDone = vi.fn();
  render(
    <EditItemForm
      item={item}
      photoUrl="https://signed/old"
      householdId="h1"
      userId="u1"
      onDone={onDone}
    />,
  );
  return { onDone, user: userEvent.setup() };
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

describe("EditItemForm photo", () => {
  it("shows the item's current photo", () => {
    setup();
    expect(screen.getByRole("img", { name: "Item photo" })).toHaveAttribute("src", "https://signed/old");
  });

  it("keeps the photo when other things change", async () => {
    const { user, onDone } = setup();

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(callArg(itemUpdate, "update")).not.toHaveProperty("photo_url");
    expect(bucket.upload).not.toHaveBeenCalled();
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("replaces the photo and deletes the old file", async () => {
    const { user, onDone } = setup();

    await user.upload(screen.getByLabelText("Photo"), photoFile());
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [newPath] = bucket.upload.mock.calls[0] as unknown as [string];
    expect(callArg(itemUpdate, "update")).toMatchObject({ photo_url: newPath });
    expect(bucket.remove).toHaveBeenCalledWith(["h1/old.webp"]);
  });

  it("removes the photo", async () => {
    const { user, onDone } = setup();

    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(callArg(itemUpdate, "update")).toMatchObject({ photo_url: null });
    expect(bucket.remove).toHaveBeenCalledWith(["h1/old.webp"]);
  });

  it("keeps the old photo, and drops the new upload, when saving fails", async () => {
    answerQueries(OFFLINE);
    const { user, onDone } = setup();

    await user.upload(screen.getByLabelText("Photo"), photoFile());
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument();
    const [newPath] = bucket.upload.mock.calls[0] as unknown as [string];
    expect(bucket.remove).toHaveBeenCalledTimes(1);
    expect(bucket.remove).toHaveBeenCalledWith([newPath]); // not the old photo
    expect(onDone).not.toHaveBeenCalled();
  });
});
