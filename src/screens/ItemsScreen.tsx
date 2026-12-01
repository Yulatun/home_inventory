import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { AddItemForm } from "@/components/AddItemForm";
import { EditItemForm } from "@/components/EditItemForm";
import { ItemSummary } from "@/components/ItemSummary";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useHousehold } from "@/context/household";
import { usePhotoUrls } from "@/hooks/usePhotoUrls";
import { ITEM_COLUMNS, type ItemRow } from "@/lib/items";
import { supabase } from "@/lib/supabase";
import { friendlyError } from "@/lib/errors";

export function ItemsScreen({ session }: { session: Session }) {
  const household = useHousehold();
  const [items, setItems] = useState<ItemRow[] | "loading">("loading");
  const [error, setError] = useState("");
  const [editingItem, setEditingItem] = useState<ItemRow | null>(null);
  const photoUrl = usePhotoUrls(items === "loading" ? [] : items);

  const fetchItems = useCallback(async () => {
    const { data, error } = await supabase
      .from("items")
      .select(ITEM_COLUMNS)
      .eq("household_id", household.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .returns<ItemRow[]>();

    if (error) {
      setError(friendlyError(error));
      return;
    }
    setItems(data);
  }, [household.id]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  if (editingItem) {
    return (
      <div className="flex h-full flex-col">
        <ScreenHeader title={editingItem.name} onBack={() => setEditingItem(null)} />
        <EditItemForm
          item={editingItem}
          photoUrl={photoUrl(editingItem)}
          householdId={household.id}
          userId={session.user.id}
          onDone={() => {
            setEditingItem(null);
            fetchItems();
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="font-semibold">Items</h1>

      {error && <p className="text-destructive text-sm">{error}</p>}

      {items === "loading" ? (
        <p className="text-muted-foreground text-sm">Loading...</p>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground text-sm">No items yet.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setEditingItem(item)}
                className="w-full px-4 py-2 text-left text-sm"
              >
                <ItemSummary item={item} photoUrl={photoUrl(item)} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <AddItemForm
        householdId={household.id}
        userId={session.user.id}
        onCreated={fetchItems}
      />
    </div>
  );
}
