import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  UNREADABLE_PHOTO,
  fetchPhotoUrls,
  fitWithin,
  uploadPhoto,
  writeWithPhoto,
} from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import { photoFile, stubImageEncoding, stubUnreadableImages } from "@/test/canvas";
import { fakeStorage } from "@/test/supabaseMock";

let bucket: ReturnType<typeof fakeStorage>;

beforeEach(() => {
  bucket = fakeStorage();
  vi.mocked(supabase.storage.from).mockReturnValue(bucket as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fitWithin", () => {
  it("shrinks so the longer side is 1280px, keeping the shape", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 960, height: 1280 });
  });

  it("never enlarges a small photo", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("uploadPhoto", () => {
  it("uploads a shrunk WebP into the household's folder", async () => {
    const { drawImage } = stubImageEncoding({ width: 4000, height: 3000 });

    const { path, error } = await uploadPhoto("h1", photoFile());

    expect(error).toBeNull();
    expect(path).toMatch(/^h1\/[\w-]+\.webp$/);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1280, 960);
    expect(supabase.storage.from).toHaveBeenCalledWith("item-photos");
    const [uploadedPath, blob] = bucket.upload.mock.calls[0] as unknown as [string, Blob];
    expect(uploadedPath).toBe(path);
    expect(blob.type).toBe("image/webp");
  });

  it("falls back to JPEG where the browser can't make WebP (Safari)", async () => {
    stubImageEncoding({ webp: false });

    const { path } = await uploadPhoto("h1", photoFile());

    expect(path).toMatch(/\.jpg$/);
    const [, blob] = bucket.upload.mock.calls[0] as unknown as [string, Blob];
    expect(blob.type).toBe("image/jpeg");
  });

  it("explains, and uploads nothing, when the photo can't be read", async () => {
    stubUnreadableImages();

    const result = await uploadPhoto("h1", photoFile("photo.heic"));

    expect(result).toEqual({ path: null, error: { message: UNREADABLE_PHOTO } });
    expect(bucket.upload).not.toHaveBeenCalled();
  });
});

describe("writeWithPhoto", () => {
  const OK = { error: null };
  const FAILED = { error: { message: "TypeError: Failed to fetch" } };

  it("just writes when there's no new photo", async () => {
    const write = vi.fn(async () => OK);

    await writeWithPhoto("h1", null, write);

    expect(write).toHaveBeenCalledWith(null);
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it("uploads first, then writes the row with the photo's path", async () => {
    stubImageEncoding();
    const write = vi.fn(async () => OK);

    const { error } = await writeWithPhoto("h1", photoFile(), write);

    expect(error).toBeNull();
    expect(write).toHaveBeenCalledWith(expect.stringMatching(/^h1\//));
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it("removes the upload again when the row can't be saved", async () => {
    stubImageEncoding();
    const write = vi.fn(async (_path: string | null) => FAILED);

    const { error } = await writeWithPhoto("h1", photoFile(), write);

    expect(error).toBe(FAILED.error);
    expect(bucket.remove).toHaveBeenCalledWith([write.mock.calls[0][0]]);
  });

  it("doesn't write the row when the upload fails", async () => {
    stubImageEncoding();
    bucket = fakeStorage({ upload: FAILED });
    vi.mocked(supabase.storage.from).mockReturnValue(bucket as never);
    const write = vi.fn(async () => OK);

    const { error } = await writeWithPhoto("h1", photoFile(), write);

    expect(error).toBe(FAILED.error);
    expect(write).not.toHaveBeenCalled();
  });
});

describe("fetchPhotoUrls", () => {
  it("maps each path to its signed link, skipping ones that failed", async () => {
    bucket = fakeStorage({
      createSignedUrls: {
        data: [
          { path: "h1/a.webp", signedUrl: "https://signed/a" },
          { path: "h1/gone.webp", signedUrl: null, error: "Object not found" },
        ],
        error: null,
      },
    });
    vi.mocked(supabase.storage.from).mockReturnValue(bucket as never);

    const urls = await fetchPhotoUrls(["h1/a.webp", "h1/gone.webp"]);

    expect(urls).toEqual({ "h1/a.webp": "https://signed/a" });
  });

  it("doesn't ask the server when there are no photos", async () => {
    expect(await fetchPhotoUrls([])).toEqual({});
    expect(bucket.createSignedUrls).not.toHaveBeenCalled();
  });
});
