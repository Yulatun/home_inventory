import { useEffect } from "react";
import { useSavedDrag } from "@/hooks/useSavedDrag";
import { saveCanvasPosition } from "@/lib/locations";
import { type Point, type Size, clampToPlan, nearestFreeSpot } from "@/lib/planLayout";

/**
 * A room or unit card on a floor plan: drag it to move it inside the plan, or
 * tap it to open it. A card dropped on another slides to the nearest free spot
 * before it's saved. Save failures are handled as described on useSavedDrag.
 *
 * `layout` holds every card's current spot on this plan (see initialLayout):
 * this card starts from its entry and keeps it up to date, so the other cards
 * know where it is.
 */
export function usePlanCard({
  id,
  size,
  layout,
  containerRef,
  onOpen,
  onSaveError,
}: {
  id: string;
  size: Size;
  layout: React.RefObject<Map<string, Point>>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onSaveError: (message: string) => void;
}) {
  const { value: pos, dragging, handlers } = useSavedDrag({
    initial: layout.current.get(id) ?? { x: 0, y: 0 },
    // The plan's size in pixels, to turn the drag distance into a fraction.
    measure: () => {
      const bounds = containerRef.current?.getBoundingClientRect();
      return { width: bounds?.width || 1, height: bounds?.height || 1 };
    },
    apply: (start, { dx, dy }, plan) =>
      clampToPlan({ x: start.x + dx / plan.width, y: start.y + dy / plan.height }, size),
    settle: (dropped) => {
      const others = [...layout.current].filter(([key]) => key !== id).map(([, spot]) => spot);
      return nearestFreeSpot(dropped, size, others);
    },
    save: (position) => saveCanvasPosition(id, position),
    onTap: onOpen,
    onSaveError,
  });

  useEffect(() => {
    layout.current.set(id, pos);
  }, [layout, id, pos]);

  const style = {
    left: `${pos.x * 100}%`,
    top: `${pos.y * 100}%`,
    width: `${size.width * 100}%`,
    height: `${size.height * 100}%`,
  };

  return { pos, style, dragging, handlers };
}
