import { vi } from "vitest";

/**
 * jsdom can't decode or draw images, so this stands in for the browser parts
 * compressPhoto uses: every photo "decodes" as `width` × `height`, and
 * canvas.toBlob returns a blob of the requested type — except WebP when
 * `webp` is false, where it returns a PNG the way Safari does.
 * `drawImage` records the size each photo was drawn at.
 */
export function stubImageEncoding({ width = 4000, height = 3000, webp = true } = {}) {
  const drawImage = vi.fn();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width, height, close: () => {} })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (callback, type) {
    const made = type === "image/webp" && !webp ? "image/png" : (type ?? "image/png");
    callback(new Blob(["photo"], { type: made }));
  });
  return { drawImage };
}

/** Makes every photo fail to decode, like a format the browser can't read. */
export function stubUnreadableImages() {
  vi.stubGlobal("createImageBitmap", vi.fn(async () => Promise.reject(new Error("bad image"))));
}

export const photoFile = (name = "shoes.jpg") => new File(["raw"], name, { type: "image/jpeg" });
