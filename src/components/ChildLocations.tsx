import { LocationList } from "@/components/LocationList";
import { type LocationRow, nextLevel } from "@/lib/locations";

/**
 * What's inside `parent` (or the household's rooms, when there's no parent):
 * a list to browse deeper, or — below boxes — a pointer to the Items tab.
 */
export function ChildLocations({
  householdId,
  parent,
  onSelect,
}: {
  householdId: string;
  parent: LocationRow | null;
  onSelect: (location: LocationRow) => void;
}) {
  const childLevel = nextLevel(parent?.level ?? null);

  if (!childLevel) {
    return (
      <p className="text-muted-foreground p-4 text-sm">
        Items stored here show up on the Items tab.
      </p>
    );
  }

  return (
    <LocationList
      key={parent?.id ?? "root"}
      householdId={householdId}
      parentId={parent?.id ?? null}
      level={childLevel}
      onSelect={onSelect}
    />
  );
}
