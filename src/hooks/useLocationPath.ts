import { useState } from "react";
import type { LocationRow } from "@/lib/locations";

/** The locations the user has drilled into, e.g. [Bedroom, Wardrobe, Top shelf]. */
export function useLocationPath() {
  const [path, setPath] = useState<LocationRow[]>([]);
  return {
    current: path.at(-1) ?? null,
    open: (location: LocationRow) => setPath((p) => [...p, location]),
    back: () => setPath((p) => p.slice(0, -1)),
  };
}
