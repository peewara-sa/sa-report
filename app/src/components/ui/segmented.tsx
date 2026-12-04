import { cn } from "@/lib/utils";

// ปุ่มกลุ่มเลือกได้อันเดียว (mini segmented control)
export function Segmented<T extends string>({ value, onChange, options, label, className }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; title?: string }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-md border bg-surface p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className="h-7 cursor-pointer rounded-[5px] px-2.5 text-[12.5px] font-medium text-muted-foreground transition hover:text-strong aria-pressed:bg-card aria-pressed:text-strong aria-pressed:shadow-sm"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
