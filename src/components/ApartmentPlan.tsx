import { useCallback, useEffect, useRef, useState } from "react";
import { usePlanCard } from "@/hooks/usePlanCard";
import { friendlyError } from "@/lib/errors";
import { type LocationRow, type PlanLocation, fetchPlanRooms } from "@/lib/locations";
import { type Point, ROOM_CARD_SIZE, initialLayout } from "@/lib/planLayout";
import { cn } from "@/lib/utils";

export function ApartmentPlan({
  householdId,
  onOpenRoom,
}: {
  householdId: string;
  onOpenRoom: (room: LocationRow) => void;
}) {
  const [rooms, setRooms] = useState<PlanLocation[] | "loading">("loading");
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const layout = useRef(new Map<string, Point>());

  const fetchRooms = useCallback(async () => {
    const { data, error } = await fetchPlanRooms(householdId);
    if (error) {
      setError(friendlyError(error));
      return;
    }
    layout.current = initialLayout(data, ROOM_CARD_SIZE);
    setRooms(data);
  }, [householdId]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  if (error) {
    return <p className="text-destructive p-4 text-sm">{error}</p>;
  }

  if (rooms === "loading") {
    return <p className="text-muted-foreground p-4 text-sm">Loading...</p>;
  }

  if (rooms.length === 0) {
    return (
      <p className="text-muted-foreground p-4 text-sm">
        No rooms yet — add one from the Locations tab.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {saveError && <p className="text-destructive text-sm">{saveError}</p>}
      <div
        ref={containerRef}
        className="bg-muted/20 relative mx-auto aspect-square w-full max-w-sm border-2"
      >
        {rooms.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            layout={layout}
            containerRef={containerRef}
            onOpen={() => onOpenRoom(room)}
            onSaveError={setSaveError}
          />
        ))}
      </div>
    </div>
  );
}

/** A room on the apartment plan: drag to arrange, tap to open its own plan. */
function RoomCard({
  room,
  layout,
  containerRef,
  onOpen,
  onSaveError,
}: {
  room: PlanLocation;
  layout: React.RefObject<Map<string, Point>>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onSaveError: (message: string) => void;
}) {
  const { style, dragging, handlers } = usePlanCard({
    id: room.id,
    size: ROOM_CARD_SIZE,
    layout,
    containerRef,
    onOpen,
    onSaveError,
  });

  return (
    <div
      {...handlers}
      style={style}
      className={cn(
        "bg-card absolute flex touch-none items-center justify-center rounded-md border p-1 text-center text-xs select-none",
        dragging && "z-10 shadow-md",
      )}
    >
      {/* Cards shrink on narrow phones: cut long names at two lines, breaking long words. */}
      <span className="line-clamp-2 w-full break-words">{room.name}</span>
    </div>
  );
}
