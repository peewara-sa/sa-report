import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type FilterOption = { value: string; label: string; count: number; color?: string };

// ตัวกรองแบบเลือกได้หลายค่า (ติ๊ก checkbox) · ว่าง = ทั้งหมด
export function MultiFilter({ label, options, selected, onChange, size = "md", allLabel = "ทั้งหมด" }: {
  size?: "sm" | "md";
  allLabel?: string;
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const active = selected.length > 0;
  const summary = !active ? allLabel
    : selected.length === 1 ? options.find((o) => o.value === selected[0])?.label ?? selected[0]
    : `${selected.length} ค่า`;
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`กรอง ${label}`}
          className={cn("inline-flex max-w-64 cursor-pointer items-center gap-1.5 rounded-md border transition hover:bg-hover",
            size === "sm" ? "h-8 px-2.5 text-[12.5px]" : "h-9 px-3 text-[13px]",
            active ? "border-primary/60 bg-brand-soft text-strong" : "bg-card text-muted-foreground")}>
          <span className="shrink-0">{label}:</span>
          <span className="min-w-0 truncate font-medium text-strong">{summary}</span>
          <ChevronDown className="size-3.5 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1.5">
        <div className="max-h-72 overflow-auto" role="listbox" aria-multiselectable aria-label={label}>
          {options.map((o) => {
            const on = selected.includes(o.value);
            return (
              <button key={o.value} type="button" role="option" aria-selected={on} onClick={() => toggle(o.value)}
                className={cn("flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-hover", o.count === 0 && !on && "text-subtle")}>
                <span className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] border", on && "border-primary bg-primary text-primary-foreground")}>
                  {on && <Check className="size-3" />}
                </span>
                {o.color && <i className={cn("size-2 shrink-0 rounded-full", o.count === 0 && "opacity-50")} style={{ background: o.color }} />}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                <span className={cn("text-[12px] text-subtle tabular", o.count === 0 && "opacity-60")}>{formatNumber(o.count)}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-1 flex justify-between border-t px-1 pt-1.5">
          <button type="button" onClick={() => onChange(options.map((o) => o.value))} className="cursor-pointer rounded px-2 py-1 text-[12px] text-muted-foreground hover:bg-hover hover:text-strong">เลือกทั้งหมด</button>
          <button type="button" onClick={() => onChange([])} disabled={!active} className="cursor-pointer rounded px-2 py-1 text-[12px] text-muted-foreground hover:bg-hover hover:text-strong disabled:cursor-default disabled:opacity-40">ล้าง</button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
