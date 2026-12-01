import { useState } from "react";
import { CategoryPicker } from "@/components/CategoryPicker";
import { ItemNameInput } from "@/components/ItemNameInput";
import { LocationPicker } from "@/components/LocationPicker";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyError } from "@/lib/errors";
import type { ItemRow } from "@/lib/items";
import { deletePhoto, writeWithPhoto } from "@/lib/photos";
import { supabase } from "@/lib/supabase";

/** Edits an item (name, quantity, move, category, photo) or retires it. */
export function EditItemForm({
  item,
  photoUrl,
  householdId,
  userId,
  onDone,
}: {
  item: ItemRow;
  /** A link to the item's current photo, if it has one. */
  photoUrl?: string;
  householdId: string;
  userId: string;
  onDone: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [newLocationId, setNewLocationId] = useState<string | null>(null);
  const [newCategoryId, setNewCategoryId] = useState<string | null>(null);
  const [newPhoto, setNewPhoto] = useState<File | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmingRetire, setConfirmingRetire] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");

    const { error } = await writeWithPhoto(householdId, newPhoto, (uploadedPath) =>
      supabase
        .from("items")
        .update({
          name,
          quantity: Number(quantity) || 1,
          updated_by: userId,
          // Only when the photo changed: re-sending the one this form loaded
          // could undo someone else's newer photo and point at a deleted file.
          ...(newPhoto || photoRemoved ? { photo_url: uploadedPath } : {}),
          ...(newLocationId ? { location_id: newLocationId } : {}),
          ...(newCategoryId ? { category_id: newCategoryId } : {}),
        })
        .eq("id", item.id),
    );

    if (error) {
      setErrorMessage(friendlyError(error));
      setStatus("error");
      return;
    }
    // The old photo is no longer used. If removing it fails, it just stays
    // in storage unused, so that isn't worth bothering the user about.
    if (item.photo_url && (newPhoto || photoRemoved)) await deletePhoto(item.photo_url);
    onDone();
  }

  async function handleRetire() {
    setStatus("saving");
    const { error } = await supabase
      .from("items")
      .update({
        status: "retired",
        retired_at: new Date().toISOString(),
        updated_by: userId,
      })
      .eq("id", item.id);

    if (error) {
      setErrorMessage(friendlyError(error));
      setStatus("error");
      return;
    }
    onDone();
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <form onSubmit={handleSave} className="flex flex-col gap-2">
        <ItemNameInput value={name} onChange={setName} required />
        <Input
          type="number"
          min={1}
          placeholder="Quantity"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
        />
        <p className="text-muted-foreground text-sm">
          Currently at: {item.locations?.name ?? "Unknown location"}. Pick a
          new location below only if you want to move it.
        </p>
        <LocationPicker householdId={householdId} onChange={setNewLocationId} />
        <p className="text-muted-foreground text-sm">
          Current category: {item.categories?.name ?? "None"}. Pick below
          only if you want to change it.
        </p>
        <CategoryPicker householdId={householdId} onChange={setNewCategoryId} />
        <PhotoPicker
          file={newPhoto}
          savedUrl={photoRemoved ? null : photoUrl}
          onPick={setNewPhoto}
          onRemove={() => {
            setNewPhoto(null);
            setPhotoRemoved(true);
          }}
        />
        <Button type="submit" disabled={status === "saving"}>
          {status === "saving" ? "Saving..." : "Save changes"}
        </Button>
      </form>

      {confirmingRetire ? (
        <div className="flex flex-col gap-2 rounded-md border p-3">
          <p className="text-sm">
            Retire "{item.name}"? It'll be removed from your active items
            list.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleRetire}
              disabled={status === "saving"}
            >
              Retire
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConfirmingRetire(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="destructive"
          onClick={() => setConfirmingRetire(true)}
        >
          Retire item
        </Button>
      )}

      {status === "error" && (
        <p className="text-destructive text-sm">{errorMessage}</p>
      )}
    </div>
  );
}
