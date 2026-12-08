import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber, formatPercent, formatPoints, percent } from "@/lib/format";
import { statusColor } from "@/lib/status";
import type { Journey, SprintSeries } from "@/lib/sprint";
import { cn } from "@/lib/utils";
import { Legend, Panel, PanelHead } from "@/components/report/Panel";
import { SprintFlowChart } from "./SprintFlowChart";
import { CrChips, EpicChip, crText, epicText } from "@/components/report/IssueRefs";
import type { IssueIndex } from "@/lib/analysis";
import { statusSortValue, useSort, type SortSpec } from "@/lib/sort";
import { SortTh } from "@/components/ui/sort-header";
import { JiraKey } from "@/components/report/JiraKey";

export interface RefCols { index: IssueIndex; showEpic: boolean; showCr: boolean }

export type JourneyFilter = "moved" | "multi" | "open" | "all";

interface Props {
  series: SprintSeries;
  query: string; setQuery: (v: string) => void;
  filter: JourneyFilter; setFilter: (v: JourneyFilter) => void;
  focus: number | null; setFocus: (v: number | null) => void;
  refs: RefCols;
}

export function MovesView({ series, query, setQuery, filter, setFilter, focus, setFocus, refs }: Props) {
  const moved = series.journeys.filter((j) => j.nums.length > 1);
  const multi = moved.filter((j) => j.nums.length >= 3);
  const movedOpen = moved.filter((j) => !j.done);
  const worst = series.sprints.reduce<{ s: (typeof series.sprints)[number]; rate: number; total: number } | null>((best, s) => {
    const total = s.done + s.carry + s.open;
    const rate = total ? s.carry / total : 0;
    return !best || rate > best.rate || (rate === best.rate && s.carry > best.s.carry) ? { s, rate, total } : best;
  }, null);

  const stats = [
    { label: "Story ที่ถูกยกข้าม Sprint", value: formatNumber(moved.length), note: `${formatPercent(percent(moved.length, series.journeys.length))} ของ ${formatNumber(series.journeys.length)} Story ที่มี Sprint` },
    { label: "ข้าม 3 Sprint ขึ้นไป", value: formatNumber(multi.length), note: "ควรคุยเรื่องขนาดหรือ dependency" },
    { label: "อัตรายกไปสูงสุด", value: worst?.s.carry ? formatPercent(worst.rate * 100) : "0%", note: worst?.s.carry ? `Sprint ${worst.s.num} · ยกไป ${formatNumber(worst.s.carry)} จาก ${formatNumber(worst.total)}` : "ไม่มี Sprint ที่ยกงานไป" },
    { label: "ถูกยกแล้วยังไม่ Done", value: formatNumber(movedOpen.length), note: "ยังค้างอยู่ใน Sprint ล่าสุด" },
  ];

  const allNums = series.sprints.map((s) => s.num);
  let rows = series.journeys.slice();
  if (filter === "moved") rows = rows.filter((j) => j.nums.length > 1);
  if (filter === "multi") rows = rows.filter((j) => j.nums.length >= 3);
  if (filter === "open") rows = rows.filter((j) => j.nums.length > 1 && !j.done);
  if (focus !== null) rows = rows.filter((j) => j.nums.includes(focus));
  const q = query.trim().toLowerCase();
  if (q) rows = rows.filter((j) => [j.story.displayId, j.story.summary, j.story.assignee, j.story.status,
    refs.showEpic ? epicText(refs.index, j.story.epicLink) : "", refs.showCr ? crText(refs.index, j.story.changeRequests) : ""].join(" ").toLowerCase().includes(q));
  rows.sort((p, r) => r.nums.length - p.nums.length || p.nums[0] - r.nums[0] || p.story.displayId.localeCompare(r.story.displayId, "en", { numeric: true }));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <article key={s.label} className="flex flex-col gap-1 rounded-xl border bg-card px-5 py-4">
            <span className="text-[13px] font-semibold text-muted-foreground">{s.label}</span>
            <strong className="font-num text-[30px] leading-tight font-semibold text-strong tabular">{s.value}</strong>
            <span className="text-[12px] text-subtle">{s.note}</span>
          </article>
        ))}
      </div>

      <Panel className="flex flex-col gap-3">
        <PanelHead
          id="sprint-chart-title"
          title="สรุปผล Sprint"
          sub={`${series.project || series.sprintSet} · แถบโค้งสีส้มคือ Story ที่ถูกยกจาก Sprint หนึ่งไปอีก Sprint · คลิกแท่งเพื่อกรองตารางด้านล่าง`}
        />
        <Legend items={[
          { color: "var(--c-status-done)", label: "ปิด Done ได้ใน Sprint นี้" },
          { color: "var(--c-sprint-carry)", label: "ยกไป Sprint ถัดไป" },
          { color: "var(--c-unassigned)", label: "อยู่ Sprint ล่าสุดแต่ยังไม่ Done" },
          { color: "var(--c-sprint-carry)", label: "เส้นทางที่ Story ถูกยกไป", ribbon: true },
        ]} />
        <SprintFlowChart series={series} focus={focus} onFocus={(n) => setFocus(focus === n ? null : n)} />
      </Panel>

      <Panel id="sprint-journey" className="scroll-mt-20 p-0 md:p-0" aria-labelledby="sprint-journey-title">
        <div className="flex flex-col gap-3 p-5 md:p-6">
          <PanelHead id="sprint-journey-title" title="ประวัติ Sprint ของ Story" sub="ดูว่า Story เริ่มที่ Sprint ไหนและปิด Done ได้ที่ Sprint ไหน">
            <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{formatNumber(rows.length)} รายการ</span>
          </PanelHead>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-carry" />Sprint ที่ถูกยกออก</span>
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-done" />Sprint ที่ Done</span>
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full border-2 border-subtle" />ยังไม่ Done</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={refs.showEpic || refs.showCr ? "ค้นหา Key, Summary, Assignee, Epic หรือ Change Request" : "ค้นหา Key, Summary หรือ Assignee"} aria-label="ค้นหาในเส้นทาง Sprint" className="pl-9" />
            </div>
            <Select value={filter} onValueChange={(v) => setFilter(v as JourneyFilter)}>
              <SelectTrigger className="w-60" aria-label="กรองเส้นทาง Sprint"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="moved">เฉพาะที่ถูกยกข้าม Sprint</SelectItem>
                <SelectItem value="multi">ข้าม 3 Sprint ขึ้นไป</SelectItem>
                <SelectItem value="open">ถูกยกแล้วยังไม่ Done</SelectItem>
                <SelectItem value="all">ทุก Story ที่มี Sprint</SelectItem>
              </SelectContent>
            </Select>
            {focus !== null && (
              <button type="button" onClick={() => setFocus(null)} aria-label={`ล้างตัวกรอง Sprint ${focus}`}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-primary bg-brand-soft px-3 text-[12.5px] font-medium text-primary">
                Sprint {focus}<X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <JourneyTable rows={rows} allNums={allNums} refs={refs} />
      </Panel>
    </div>
  );
}

const JOURNEY_SORT = (refs: RefCols): SortSpec<Journey> => ({
  key: { value: (j) => j.story.displayId, kind: "key" },
  summary: { value: (j) => j.story.summary },
  epic: { value: (j) => epicText(refs.index, j.story.epicLink) },
  cr: { value: (j) => j.story.changeRequests.join(" "), kind: "key" },
  path: { value: (j) => j.nums[0] * 1000 + j.nums.length },
  start: { value: (j) => j.nums[0] },
  done: { value: (j) => (j.done ? j.nums[j.nums.length - 1] : null) },
  count: { value: (j) => j.nums.length },
  status: { value: (j) => statusSortValue(j.story.status) },
  sp: { value: (j) => { const n = Number(j.story.storyPoints); return Number.isFinite(n) && j.story.storyPoints !== "" ? n : null; } },
});

function JourneyTable({ rows: input, allNums, refs }: { rows: Journey[]; allNums: number[]; refs: RefCols }) {
  const sort = useSort(input, JOURNEY_SORT(refs));
  const rows = sort.sorted;
  if (!rows.length) return <div className="border-t px-6 py-10 text-center text-[13px] text-muted-foreground">ไม่พบ User Story ตามตัวกรอง</div>;
  const th = "px-3 py-2.5 text-left text-[12px] font-semibold text-muted-foreground whitespace-nowrap";
  return (
    <div className="max-h-[560px] overflow-auto border-t">
      <table className="w-full border-collapse text-[13.5px]">
        <thead className="sticky top-0 z-[1] bg-surface">
          <tr className="border-b">
            {refs.showEpic && <SortTh k="epic" sort={sort} className={cn(th, "pl-5")}>Epic</SortTh>}
            <SortTh k="key" sort={sort} className={cn(th, refs.showEpic ? "" : "pl-5")}>User Story</SortTh>
            <SortTh k="summary" sort={sort} className={th}>Summary</SortTh>
            {refs.showCr && <SortTh k="cr" sort={sort} className={cn(th, "whitespace-normal")}>Change Request</SortTh>}
            <SortTh k="path" sort={sort} className={th}>เส้นทาง Sprint</SortTh>
            <SortTh k="start" sort={sort} className={th}>เริ่ม</SortTh>
            <SortTh k="done" sort={sort} className={th}>Done ที่</SortTh>
            <SortTh k="count" sort={sort} align="right" className={cn(th, "text-right whitespace-normal")}>จำนวน Sprint</SortTh>
            <SortTh k="status" sort={sort} className={th}>สถานะ</SortTh>
            <SortTh k="sp" sort={sort} align="right" className={cn(th, "pr-5 text-right whitespace-normal")}>Story Point</SortTh>
          </tr>
        </thead>
        <tbody>
          {rows.map((j) => (
            <tr key={j.story.id} className="border-b border-line-subtle transition-colors hover:bg-hover/60">
              {refs.showEpic && <td className="max-w-[140px] py-2.5 pr-2 pl-5"><EpicChip index={refs.index} epicKey={j.story.epicLink} /></td>}
              <td className={cn("py-2.5 pr-3 font-semibold whitespace-nowrap text-strong", refs.showEpic ? "pl-3" : "pl-5")}><JiraKey id={j.story.displayId} /></td>
              <td className={cn("truncate px-3", refs.showEpic || refs.showCr ? "max-w-[140px]" : "max-w-[320px]")} title={j.story.summary}>{j.story.summary || "-"}</td>
              {refs.showCr && <td className="px-3"><CrChips index={refs.index} keys={j.story.changeRequests} compact /></td>}
              <td className="w-[10%] min-w-[120px] px-3"><SprintPath allNums={allNums} nums={j.nums} done={j.done} /></td>
              <td className="px-3 whitespace-nowrap">Sprint {j.nums[0]}</td>
              <td className={cn("px-3 whitespace-nowrap", j.done ? "font-semibold text-[var(--c-status-done)]" : "text-subtle")}>
                {j.done ? `Sprint ${j.nums[j.nums.length - 1]}` : "ยังไม่ Done"}
              </td>
              <td className="px-3 text-right tabular">{formatNumber(j.nums.length)}</td>
              <td className="px-3 whitespace-nowrap">
                <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: statusColor(j.story.status) }} />
                {j.story.status}
              </td>
              <td className="pr-5 pl-3 text-right tabular">{formatPoints(j.story.storyPoints) || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SprintPath({ allNums, nums, done }: { allNums: number[]; nums: number[]; done: boolean }) {
  const w = 200;
  const pad = 8;
  const pos = new Map(allNums.map((n, i) => [n, allNums.length > 1 ? pad + (i * (w - pad * 2)) / (allNums.length - 1) : w / 2]));
  return (
    <svg className="block h-[22px] w-full" viewBox={`0 0 ${w} 22`} preserveAspectRatio="none" role="img" aria-label={`Sprint ${nums.join(" → ")}`}>
      {allNums.map((n) => <circle key={n} cx={pos.get(n)} cy={11} r={2} fill="var(--line-strong)" />)}
      {nums.length > 1 && <line x1={pos.get(nums[0])} x2={pos.get(nums[nums.length - 1])} y1={11} y2={11} stroke="var(--c-sprint-carry)" strokeWidth={2} />}
      {nums.map((n, i) => {
        const last = i === nums.length - 1;
        const fill = !last ? "var(--c-sprint-carry)" : done ? "var(--c-status-done)" : "var(--bg-card)";
        return <circle key={n} cx={pos.get(n)} cy={11} r={5} fill={fill} stroke={!last || done ? "var(--bg-card)" : "var(--subtle)"} strokeWidth={2}><title>Sprint {n}</title></circle>;
      })}
    </svg>
  );
}
