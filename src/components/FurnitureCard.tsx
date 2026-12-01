import { usePlanCard } from "@/hooks/usePlanCard";
import { type PlanLocation, unitTypeIcon, unitTypeLabel } from "@/lib/locations";
import { type Point, UNIT_CARD_SIZE } from "@/lib/planLayout";
import { cn } from "@/lib/utils";

/** A unit on a room's floor plan: drag to arrange, tap to open. */
export function FurnitureCard({
  unit,
  layout,
  containerRef,
  onOpen,
  onSaveError,
}: {
  unit: PlanLocation;
  layout: React.RefObject<Map<string, Point>>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onSaveError: (message: string) => void;
}) {
  const { style, dragging, handlers } = usePlanCard({
    id: unit.id,
    size: UNIT_CARD_SIZE,
    layout,
    containerRef,
    onOpen,
    onSaveError,
  });
  const Icon = unitTypeIcon(unit.unit_type);

  return (
    <div
      {...handlers}
      style={style}
      title={unitTypeLabel(unit.unit_type) ?? unit.name}
      className={cn(
        "bg-card absolute flex touch-none flex-col items-center justify-center gap-0.5 rounded-md border p-1 text-center select-none",
        dragging && "z-10 shadow-md",
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      <span className="w-full truncate text-[10px] leading-tight">
        {unit.name}
      </span>
    </div>
  );
}
