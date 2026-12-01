import { ChildLocations } from "@/components/ChildLocations";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useHousehold } from "@/context/household";
import { useLocationPath } from "@/hooks/useLocationPath";

export function LocationsScreen() {
  const household = useHousehold();
  const { current, open, back } = useLocationPath();

  return (
    <div className="flex h-full flex-col">
      <ScreenHeader title={current?.name ?? "Locations"} onBack={current ? back : undefined} />
      <ChildLocations householdId={household.id} parent={current} onSelect={open} />
    </div>
  );
}
