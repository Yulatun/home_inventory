import { supabase } from "@/lib/supabase";

/** Private bucket: photos are only reachable through signed URLs (see schema.sql). */
const BUCKET = "item-photos";
/** Longest side after shrinking: plenty to recognise an item on a phone. */
const MAX_SIDE = 1280;
/** Compression quality: most photos land well under 200KB. */
const QUALITY = 0.72;
/**
 * How long a photo link works. Lists get new links whenever their set of
 * photos changes; a long lifetime covers a list left open on the phone.
 */
const URL_LIFETIME_SECONDS = 12 * 60 * 60;

export const UNREADABLE_PHOTO = "Couldn't read that photo. Try a JPEG or PNG.";

type StorageError = { message: string } | null;

/** Scales width × height down (never up) so the longer side is at most `maxSide`. */
export function fitWithin(width: number, height: number, maxSide = MAX_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(UNREADABLE_PHOTO))),
      type,
      QUALITY,
    ),
  );
}

/**
 * Shrinks a photo in the browser and re-encodes it as WebP — or as JPEG where
 * the browser can't write WebP (Safari quietly hands back a PNG instead).
 */
export async function compressPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const { width, height } = fitWithin(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
  image.close();
  const webp = await canvasToBlob(canvas, "image/webp");
  return webp.type === "image/webp" ? webp : canvasToBlob(canvas, "image/jpeg");
}

/** Shrinks and uploads a photo into the household's folder; returns its path. */
export async function uploadPhoto(
  householdId: string,
  file: File,
): Promise<{ path: string; error: null } | { path: null; error: { message: string } }> {
  let photo: Blob;
  try {
    photo = await compressPhoto(file);
  } catch {
    return { path: null, error: { message: UNREADABLE_PHOTO } };
  }
  const extension = photo.type === "image/webp" ? "webp" : "jpg";
  const path = `${householdId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, photo, { contentType: photo.type });
  return error ? { path: null, error } : { path, error: null };
}

export async function deletePhoto(path: string) {
  return await supabase.storage.from(BUCKET).remove([path]);
}

/**
 * Saves a row together with an optional new photo: uploads `file` first, then
 * runs `write` with its path (null when there's no new photo). If the write
 * fails, the upload is removed again, so no unused photo is left behind.
 */
export async function writeWithPhoto(
  householdId: string,
  file: File | null,
  write: (uploadedPath: string | null) => PromiseLike<{ error: StorageError }>,
): Promise<{ error: StorageError }> {
  if (!file) return await write(null);
  const upload = await uploadPhoto(householdId, file);
  if (upload.error) return { error: upload.error };
  const result = await write(upload.path);
  // Rare edge: if the row was saved but the answer got lost (signal dropped),
  // the photo is removed anyway and the item shows a placeholder. Accepted
  // for now; picking the photo again fixes it.
  if (result.error) await deletePhoto(upload.path);
  return result;
}

/** Signed links for the given photo paths, keyed by path. */
export async function fetchPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, URL_LIFETIME_SECONDS);
  return Object.fromEntries(
    (data ?? []).flatMap((entry) => (entry.path && entry.signedUrl ? [[entry.path, entry.signedUrl]] : [])),
  );
}
