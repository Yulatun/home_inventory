import type { Session } from "@supabase/supabase-js";
import { ApartmentPlan } from "@/components/ApartmentPlan";
import { ChildLocations } from "@/components/ChildLocations";
import { RoomPlan } from "@/components/RoomPlan";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Button } from "@/components/ui/button";
import { useHousehold } from "@/context/household";
import { useLocationPath } from "@/hooks/useLocationPath";
import { supabase } from "@/lib/supabase";

/** The apartment plan; tap a room for its plan, then a unit for its shelves. */
export function HomeScreen({ session }: { session: Session }) {
  const household = useHousehold();
  const { current, open, back } = useLocationPath();

  if (current) {
    return (
      <div className="flex h-full flex-col">
        <ScreenHeader title={current.name} onBack={back} />
        {current.level === "room" ? (
          <RoomPlan householdId={household.id} roomId={current.id} onOpenUnit={open} />
        ) : (
          <ChildLocations householdId={household.id} parent={current} onSelect={open} />
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-semibold">{household.name}</h1>
        <p className="text-muted-foreground text-sm">
          Signed in as <span className="font-medium">{session.user.email}</span>
        </p>
        <Button variant="outline" size="sm" onClick={() => supabase.auth.signOut()}>
          Sign out
        </Button>
      </div>
      <ApartmentPlan householdId={household.id} onOpenRoom={open} />
    </div>
  );
}
