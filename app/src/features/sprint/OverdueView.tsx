import { useState } from "react";
import { CalendarCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { formatDay } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { computeSprintOverdue, SprintDates, SprintSeries } from "@/lib/sprint";
import { cn } from "@/lib/utils";
import { Legend, Panel, PanelHead } from "@/components/report/Panel";
import { OverdueBySprintChart, OverdueDaysChart } from "./OverdueCharts";
import { SprintDatesDialog } from "./SprintDatesDialog";

type Kind = "all" | "doneLate" | "openLate";

interface Props {
  series: SprintSeries;
  result: ReturnType<typeof computeSprintOverdue>;
  base: "first" | "last";
  setBase: (b: "first" | "last") => void;
  dates: SprintDates;
  onSaveDates: (d: SprintDates) => void;
  onPickStory: (key: string) => void;
}

export function OverdueView({ series, result, base, setBase, dates, onSaveDates, onPickStory }: Props) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pickRaw, setPick] = useState<number | null>(null);
  const [kind, setKind] = useState<Kind>("all");
  const label = series.project || series.sprintSet;

  // Sprint ที่เลือกไม่มีในชุดนี้แล้ว → กลับไปทุก Sprint
  const pick = result.sprints.some((s) => s.num === pickRaw) ? pickRaw : null;
  const togglePick = (num: number | null) => setPick(pick === num ? null : num);

  const dialog = <SprintDatesDialog open={dialogOpen} onOpenChange={setDialogOpen} series={series} dates={dates} onSave={onSaveDates} />;
  const editBtn = (
    <Button variant="outline" size="icon" onClick={() => setDialogOpen(true)} title="ตั้งวันที่ Start / End ของ Sprint" aria-label="ตั้งวันที่ Start / End ของ Sprint">
      <CalendarCog />
    </Button>
  );

  const head = (
    <PanelHead
      id="sprint-overdue-title"
      title="Story ที่เกินกำหนด Sprint"
      sub={`${label} · เทียบวัน Resolved กับวัน End ของ${base === "last" ? " Sprint สุดท้ายที่ Story อยู่" : " Sprint แรกที่ Story ถูกวางแผน"} · ที่ยังไม่ Done นับถึงวันนี้`}
    >
      <Segmented
        label="เทียบกับ Sprint ไหน"
        value={base}
        onChange={setBase}
        options={[
          { value: "first", label: "Sprint แรก", title: "เทียบกับ Sprint แรกที่ Story ถูกวางแผน" },
          { value: "last", label: "Sprint สุดท้าย", title: "เทียบกับ Sprint สุดท้ายที่ Story อยู่ (หลังถูกยกแล้ว)" },
        ]}
      />
      {editBtn}
    </PanelHead>
  );

  if (!result.datedSprints) {
    return (
      <Panel className="flex flex-col gap-4">
        {head}
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-10 text-center">
          <p className="text-[13.5px] text-muted-foreground">ยังไม่มีวันที่ Start / End ของ Sprint ในชุด {label}</p>
          <Button size="sm" onClick={() => setDialogOpen(true)}><CalendarCog />ใส่วันที่ Sprint</Button>
        </div>
        {dialog}
      </Panel>
    );
  }

  const legend = [
    { kind: "openLate", label: "เกินกำหนด · ยังไม่ Done", color: "var(--c-status-blocked)" },
    { kind: "doneLate", label: "เกินกำหนด · Done แล้ว", color: "var(--c-sprint-carry)" },
    { kind: "onTime", label: "Done ทันกำหนด", color: "var(--c-status-done)" },
    { kind: "pending", label: "ยังไม่ถึงกำหนด", color: "var(--c-status-progress)" },
    { kind: "nodate", label: "ไม่มีวันที่ Sprint", color: "var(--c-unassigned)" },
  ] as const;
  const legendItems = legend
    .filter((c) => c.kind !== "nodate" || result.counts.nodate)
    .map((c) => ({ color: c.color, label: c.label, value: formatNumber(result.counts[c.kind]) }));

  const lateOf = (s: (typeof result.sprints)[number]) => (kind === "all" ? s.doneLate + s.openLate : s[kind]);
  const rows = result.rows.filter((r) => (pick == null || r.baseNum === pick) && (kind === "all" || r.kind === kind));
  const kindText = { all: "Story ที่เกินกำหนด", doneLate: "Story ที่ Done เกินกำหนด", openLate: "Story ที่เลยกำหนดแต่ยังไม่ Done" }[kind];
  const picked = result.sprints.find((s) => s.num === pick);

  return (
    <Panel className="flex flex-col gap-4">
      {head}
      <Legend items={legendItems} />
      {!result.rows.length ? (
        <p className="rounded-lg border border-dashed py-8 text-center text-[13.5px] text-muted-foreground">ไม่มี Story ที่เกินกำหนดใน Sprint ที่ใส่วันที่ไว้</p>
      ) : (
        <>
          <div>
            <h4 className="mb-1 text-[13.5px] font-semibold text-strong">
              แยกตาม Sprint <span className="ml-1 text-[12px] font-normal text-subtle">คลิกแท่งหรือเลือก Sprint ด้านล่างเพื่อดูรายชื่อ Story</span>
            </h4>
            <OverdueBySprintChart sprints={result.sprints} pick={pick} onPick={togglePick} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือก Sprint">
              <Chip active={pick == null} count={result.sprints.reduce((t, s) => t + lateOf(s), 0)} onClick={() => setPick(null)}>ทุก Sprint</Chip>
              {result.sprints.filter((s) => s.end != null).map((s) => (
                <Chip key={s.num} active={pick === s.num} count={lateOf(s)} onClick={() => togglePick(s.num)}>Sprint {s.num}</Chip>
              ))}
            </div>
            <Segmented
              label="กรองประเภทที่เกินกำหนด"
              value={kind}
              onChange={setKind}
              options={[{ value: "all", label: "ทั้งหมด" }, { value: "doneLate", label: "Done เกินกำหนด" }, { value: "openLate", label: "ยังไม่ Done" }]}
            />
          </div>
          <p className="text-[12.8px] font-semibold text-muted-foreground">
            {kindText}{picked ? ` · Sprint ${pick} (End ${formatDay(picked.end)})` : " · ทุก Sprint"} · {formatNumber(rows.length)} รายการ
          </p>
          {rows.length ? (
            <OverdueDaysChart rows={rows} onPick={onPickStory} />
          ) : (
            <p className="rounded-lg border border-dashed py-8 text-center text-[13.5px] text-muted-foreground">{picked ? `Sprint ${pick} ไม่มี${kindText}` : `ไม่มี${kindText}`}</p>
          )}
        </>
      )}
      {dialog}
    </Panel>
  );
}

function Chip({ active, count, onClick, children }: { active: boolean; count: number; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] text-muted-foreground transition hover:text-strong",
        !count && "opacity-55",
        active && "border-primary bg-brand-soft text-primary opacity-100",
      )}
    >
      <span>{children}</span>
      <b className={cn("font-semibold tabular", active ? "text-primary" : "text-strong")}>{formatNumber(count)}</b>
    </button>
  );
}
