import { cn } from "@/lib/utils";
import { TONE_CLASSES, labelFor, toneFor } from "@/lib/crm/constants";

export function StatusBadge({ value, className }: { value: string | null | undefined; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES[toneFor(value)],
        className,
      )}
    >
      {labelFor(value)}
    </span>
  );
}
