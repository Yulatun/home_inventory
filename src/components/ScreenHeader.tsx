import { ChevronLeft } from "lucide-react";

/** A screen's title bar, with a back arrow when there's somewhere to go back to. */
export function ScreenHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="flex items-center gap-2 border-b p-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="text-muted-foreground -ml-2 flex items-center p-2"
          aria-label="Back"
        >
          <ChevronLeft className="size-5" />
        </button>
      )}
      <h1 className="font-semibold">{title}</h1>
    </div>
  );
}
