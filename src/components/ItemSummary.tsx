import { Package } from "lucide-react";
import type { ItemRow } from "@/lib/items";

/** An item's line in a list: photo (or a placeholder), name, and where it is. */
export function ItemSummary({ item, photoUrl }: { item: ItemRow; photoUrl?: string }) {
  return (
    <span className="flex w-full items-center gap-3">
      {photoUrl ? (
        <img src={photoUrl} alt="" loading="lazy" className="size-10 shrink-0 rounded object-cover" />
      ) : (
        <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded">
          <Package className="size-5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{item.name}</span>
      <span className="text-muted-foreground shrink-0 text-xs">
        {item.categories?.name ? `${item.categories.name} - ` : ""}
        {item.quantity > 1 ? `x${item.quantity} - ` : ""}
        {item.locations?.name ?? "Unknown location"}
      </span>
    </span>
  );
}
