import { useState } from "react";
import { CalendarDays, CornerDownRight, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dateToDay, dayToIso, dayToLocalDate, formatDay, isoToDay } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface IsoRange { start: string; end: string }

// ช่องเลือกช่วงวันที่ (Start–End) ช่องเดียว: คลิกวันแรก = Start, คลิกวันที่สอง = End แล้วปิดเอง
export function DateRangeField({ value, onChange, suggestion, label }: {
  value: IsoRange | undefined;
  onChange: (v: IsoRange | undefined) => void;
  suggestion?: { range: IsoRange; text: string };
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<number | null>(null); // Start ที่คลิกไว้ รอคลิก End
  const s = isoToDay(value?.start);
  const e = isoToDay(value?.end);
  const has = s != null && e != null;

  const selected = anchor != null
    ? { from: dayToLocalDate(anchor), to: undefined }
    : has ? { from: dayToLocalDate(s), to: dayToLocalDate(e) } : undefined;
  const defaultMonth = selected?.from ?? (suggestion ? dayToLocalDate(isoToDay(suggestion.range.start)!) : undefined);

  function handleDay(date: Date) {
    const day = dateToDay(date)!;
    if (anchor == null) { setAnchor(day); return; }
    const [a, b] = day < anchor ? [day, anchor] : [anchor, day];
    onChange({ start: dayToIso(a), end: dayToIso(b) });
    setAnchor(null);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setAnchor(null); }}>
      <div className="flex min-w-0 items-center gap-1">
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn(
              "flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md border bg-[var(--bg-input)] px-3 text-left text-[13.5px] outline-none transition hover:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/30",
              open && "border-ring ring-2 ring-ring/20",
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-subtle" />
            {has ? (
              <>
                <span className="truncate text-strong tabular">{formatDay(s)} – {formatDay(e)}</span>
                <span className="ml-auto shrink-0 text-[12px] text-subtle tabular">{formatNumber(e - s + 1)} วัน</span>
              </>
            ) : (
              <span className="truncate text-subtle">เลือกช่วงวันที่</span>
            )}
          </button>
        </PopoverTrigger>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          aria-label={`ล้าง${label}`}
          title="ล้าง"
          className={cn("grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-subtle transition hover:bg-hover hover:text-strong", !has && "invisible")}
        >
          <X className="size-3.5" />
        </button>
      </div>
      <PopoverContent align="start" className="w-auto p-3">
        <Calendar
          mode="range"
          numberOfMonths={2}
          defaultMonth={defaultMonth}
          selected={selected}
          onDayClick={handleDay}
          onSelect={() => { /* จัดการเองใน onDayClick */ }}
        />
        <div className="mt-2 flex min-h-8 flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[12.5px]">
          <span className="text-muted-foreground">
            {anchor != null ? <>Start <b className="text-strong">{formatDay(anchor)}</b> · คลิกวัน End</> : "คลิกวัน Start แล้วคลิกวัน End"}
          </span>
          {suggestion && anchor == null && (
            <button
              type="button"
              onClick={() => { onChange(suggestion.range); setOpen(false); }}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md bg-brand-soft px-2.5 font-medium text-primary transition hover:bg-primary hover:text-primary-foreground"
            >
              <CornerDownRight className="size-3.5" />{suggestion.text}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
