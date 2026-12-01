import { useEffect, useState } from "react";
import { fetchPhotoUrls } from "@/lib/photos";

type PhotoOwner = { photo_url: string | null };

/**
 * Signed links for the items' photos, fetched in one request whenever the
 * set of photos changes. Returns a lookup: `photoUrl(item)` is undefined for
 * an item without a photo, or until its link arrives (the list shows a
 * placeholder meanwhile).
 */
export function usePhotoUrls(items: readonly PhotoOwner[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  // A string, so a re-fetched list with the same photos doesn't ask again.
  const pathsKey = items.flatMap((item) => (item.photo_url ? [item.photo_url] : [])).join("\n");

  useEffect(() => {
    let current = true;
    fetchPhotoUrls(pathsKey ? pathsKey.split("\n") : []).then((fetched) => {
      if (current) setUrls(fetched);
    });
    return () => {
      current = false;
    };
  }, [pathsKey]);

  return (item: PhotoOwner) => (item.photo_url ? urls[item.photo_url] : undefined);
}
