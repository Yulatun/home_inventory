import { Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Pick, change or remove an item's photo. Shows the newly picked `file` if
 * there is one, else `savedUrl` (the photo the item already has). On a phone
 * the file picker offers the camera as well as the gallery.
 */
export function PhotoPicker({
  file,
  savedUrl,
  onPick,
  onRemove,
}: {
  file: File | null;
  savedUrl?: string | null;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { previewUrl, preview: makePreview } = useFilePreview(file);
  const preview = previewUrl ?? savedUrl ?? null;

  return (
    <div className="flex items-center gap-3">
      {preview ? (
        <img src={preview} alt="Item photo" className="size-16 rounded-md object-cover" />
      ) : (
        <span className="bg-muted text-muted-foreground flex size-16 items-center justify-center rounded-md">
          <Camera className="size-6" aria-hidden="true" />
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label="Photo"
        className="hidden"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) {
            makePreview(picked);
            onPick(picked);
          }
          event.target.value = ""; // so picking the same file again still counts
        }}
      />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
        {preview ? "Change photo" : "Add photo"}
      </Button>
      {preview && (
        <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
          Remove
        </Button>
      )}
    </div>
  );
}

/**
 * A temporary link to show a picked file before it's uploaded. It's made when
 * the file is picked, shown only while that file is still the chosen one (the
 * form may clear it), and freed when replaced or when the picker goes away.
 */
function useFilePreview(file: File | null) {
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
    };
  }, []);

  function preview(next: File) {
    if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
    lastUrl.current = URL.createObjectURL(next);
    setPicked({ file: next, url: lastUrl.current });
  }

  return { previewUrl: picked && picked.file === file ? picked.url : null, preview };
}
