import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { CountUp } from "@/components/ui/count-up";
import type { BrWithStories } from "@/lib/analysis";
import { statusSummary } from "@/lib/analysis";
import type { Issue } from "@/lib/dataset";
import { formatNumber, formatPercent, percent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { JiraKey } from "./JiraKey";

// KPI: รายการที่ไม่ผูกกัน (เขียวเมื่อเป็น 0)
export function UnlinkedKpi({ title, items, total, totalLabel, emptyText }: { title: string; items: Issue[]; total: number; totalLabel: string; emptyText: string }) {
  const clear = items.length === 0;
  const sorted = [...items].sort((x, y) => x.displayId.localeCompare(y.displayId, "en", { numeric: true }));
  return (
    <article className={cn("flex min-w-0 flex-col gap-1 rounded-xl border p-5 md:p-6", clear ? "border-[color-mix(in_srgb,var(--green)_32%,var(--line))] bg-[color-mix(in_srgb,var(--green)_7%,var(--bg-card))]"
        // มีรายการค้าง → ไฮไลต์แดง: พื้นแดงอ่อน + ขอบแดง + แถบแดงด้านซ้าย
        : "border-[color-mix(in_srgb,var(--red)_45%,var(--line))] border-l-4 border-l-[var(--red)] bg-[color-mix(in_srgb,var(--red)_7%,var(--bg-card))]")}>
      <span className={cn("flex items-center gap-2 text-[13.5px] font-semibold", clear ? "text-muted-foreground" : "text-[var(--red-text)]")}>
        {clear ? <i className="size-2 rounded-full bg-[var(--green)]" /> : <AlertTriangle className="size-4 shrink-0 text-[var(--red)]" aria-hidden />}{title}
      </span>
      <div className="flex items-baseline gap-2">
        <strong className={cn("font-num text-[52px] leading-none font-semibold tabular", clear ? "text-[var(--green)]" : "text-[var(--red-text)]")}><CountUp text={formatNumber(items.length)} /></strong>
        <span className="text-[13px] text-subtle">รายการ</span>
      </div>
      <span className={cn("text-[12.5px]", clear ? "text-[var(--green)]" : "font-medium text-[var(--red-text)]")}>{formatPercent(percent(items.length, total))} ของ {totalLabel} ทั้งหมด</span>
      <div className={cn("mt-3 max-h-56 overflow-y-auto border-t pt-3", !clear && "border-[color-mix(in_srgb,var(--red)_25%,var(--line))]")}>
        {clear ? (
          <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground"><CheckCircle2 className="size-4 text-[var(--green)]" />{emptyText}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {sorted.map((it) => (
              <li key={it.id} className="flex min-w-0 items-baseline gap-2 text-[13px]">
                <JiraKey id={it.displayId} />
                <span className="truncate text-muted-foreground" title={`${it.summary || "ไม่มี Summary"} · สถานะ ${it.status}`}>{it.summary || "ไม่มี Summary"} · สถานะ {it.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export function RecommendationList({ items, emptyText }: { items: BrWithStories[]; emptyText: string }) {
  if (!items.length) return <p className="py-6 text-center text-[13px] text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="flex max-h-80 flex-col divide-y divide-line-subtle overflow-y-auto">
      {items.map((br) => (
        <li key={br.id} className="flex flex-col gap-0.5 py-2.5">
          <div className="flex min-w-0 items-baseline gap-2 text-[13.5px]">
            <JiraKey id={br.displayId} />
            <span className="truncate" title={br.summary}>{br.summary || "ไม่มี Summary"}</span>
          </div>
          <span className="text-[12px] text-subtle">
            สถานะ Business Requirement ปัจจุบัน: {br.status} · Story {formatNumber(br.linkedStories.length)} เรื่อง ({statusSummary(br.linkedStories).map((s) => `${s.status} ${formatNumber(s.count)}`).join(", ")})
          </span>
        </li>
      ))}
    </ul>
  );
}
