import { useRef, useState } from "react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Analysis } from "@/lib/analysis";
import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { formatNumber } from "@/lib/format";
import { isStrictDoneStatus, statusColor, statusGroupKey, STATUS_GROUPS } from "@/lib/status";
import { cn } from "@/lib/utils";
import { JiraKey } from "./JiraKey";
import { Panel, PanelHead } from "./Panel";

type Timeline = Analysis["storyTimeline"];
const shortDate = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" });
const fullDate = new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric" });
const weekdayFmt = new Intl.DateTimeFormat("th-TH", { weekday: "long" });

export function StoryTimeline({ timeline }: { timeline: Timeline }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const allCollapsed = timeline.items.length > 0 && collapsed.size === timeline.items.length;

  const badge = !timeline.available ? "ไม่ได้ตรวจ" : `${formatNumber(timeline.datedCount)} Story · ${formatNumber(timeline.items.length)} วัน`;

  function jumpTo(index: number) {
    const item = timeline.items[index];
    if (!item) return;
    setCollapsed((c) => { const n = new Set(c); n.delete(item.key); return n; });
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-day="${item.key}"]`);
    if (el && scrollRef.current) scrollRef.current.scrollTo({ top: el.offsetTop - 4, behavior: "smooth" });
    setFlash(item.key);
    setTimeout(() => setFlash(null), 1200);
  }

  const seen = [...new Set(timeline.items.flatMap((i) => i.stories.map((s) => s.status)))].sort((x, y) => x.localeCompare(y, "th"));
  const maxCount = Math.max(1, ...timeline.items.map((i) => i.count));

  return (
    <Panel className="flex flex-col gap-3">
      <PanelHead title="Timeline การสร้าง User Story" sub="รายการ User Story ที่สร้างในแต่ละวัน เรียงจากเก่าไปใหม่ (จุดสีหน้า Key คือสถานะ)">
        {timeline.items.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(timeline.items.map((i) => i.key)))}>
            {allCollapsed ? <ChevronsUpDown /> : <ChevronsDownUp />}{allCollapsed ? "ขยายทั้งหมด" : "ย่อทั้งหมด"}
          </Button>
        )}
        <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{badge}</span>
      </PanelHead>
      {!timeline.available ? (
        <p className="py-6 text-center text-[13px] text-muted-foreground">ไม่พบคอลัมน์ Created ในข้อมูล</p>
      ) : !timeline.items.length ? (
        <p className="py-6 text-center text-[13px] text-muted-foreground">ยังไม่มีวันที่สร้าง User Story ให้แสดง</p>
      ) : (
        <>
          <TimelineChart items={timeline.items} onPick={jumpTo} />
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
            {seen.map((s) => <span key={s} className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: statusColor(s) }} />{s}</span>)}
          </div>
          <div ref={scrollRef} className="relative max-h-[520px] overflow-y-auto pr-1" tabIndex={0} aria-label="Timeline การสร้าง User Story">
            <ol className="relative m-0 list-none p-0">
              {timeline.items.map((item) => {
                const isCollapsed = collapsed.has(item.key);
                const done = item.stories.filter((s) => isStrictDoneStatus(s.status)).length;
                return (
                  <li key={item.key} data-day={item.key} className="grid grid-cols-[112px_18px_minmax(0,1fr)] gap-x-3 pb-3">
                    <time dateTime={item.key} className="flex flex-col pt-2 text-right leading-tight">
                      <span className="text-[13px] font-semibold text-strong">{dateFmt.format(item.date)}</span>
                      <span className="text-[11.5px] text-subtle">{weekdayFmt.format(item.date)}</span>
                    </time>
                    <span className="relative flex justify-center" aria-hidden>
                      <span className="absolute top-0 bottom-[-12px] w-px bg-line" />
                      <span className="relative mt-3 size-2.5 rounded-full border-2 border-[var(--bg-card)] bg-[var(--c-sprint-current)] ring-1 ring-line" />
                    </span>
                    <div className={cn("rounded-lg border bg-surface px-3.5 py-2.5 transition-[outline]", flash === item.key && "outline-2 outline-offset-2 outline-[var(--c-sprint-current)]")}>
                      <div className="flex items-center gap-3">
                        <strong className="font-num text-[18px] font-semibold text-strong tabular">{formatNumber(item.count)} <small className="font-sans text-[12px] font-normal text-subtle">User Story</small></strong>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-subtle" aria-hidden>
                          <span className="block h-full rounded-full bg-[var(--c-sprint-current)]" style={{ width: `${(item.count / maxCount) * 100}%` }} />
                        </div>
                        <span className="text-[12px] text-muted-foreground tabular">Done {formatNumber(done)}/{formatNumber(item.count)}</span>
                        <button type="button" aria-expanded={!isCollapsed} aria-label={`ย่อหรือขยายรายการของ ${dateFmt.format(item.date)}`}
                          onClick={() => setCollapsed((c) => { const n = new Set(c); if (n.has(item.key)) n.delete(item.key); else n.add(item.key); return n; })}
                          className="grid size-7 cursor-pointer place-items-center rounded-md text-subtle hover:bg-hover hover:text-strong">
                          <ChevronDown className={cn("size-4 transition-transform", isCollapsed && "-rotate-90")} />
                        </button>
                      </div>
                      {!isCollapsed && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {item.stories.slice().sort((x, y) => x.displayId.localeCompare(y.displayId, "en", { numeric: true })).map((s) => (
                            <span key={s.id} title={`${s.summary || s.displayId} — ${s.status}`} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-0.5 text-[12px]">
                              <i className="size-2 rounded-full" style={{ background: statusColor(s.status) }} />
                              <JiraKey id={s.displayId} className="font-medium" />
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
          {timeline.invalidCount > 0 && <p className="text-[12px] text-subtle">ข้าม {formatNumber(timeline.invalidCount)} Story ที่ไม่มีวันที่สร้างหรืออ่านรูปแบบวันที่ไม่ได้</p>}
        </>
      )}
    </Panel>
  );
}

function TimelineChart({ items, onPick }: { items: Timeline["items"]; onPick: (i: number) => void }) {
  const groups = STATUS_GROUPS.filter((g) => items.some((i) => i.stories.some((s) => statusGroupKey(s.status) === g.key)));
  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    legend: { show: groups.length > 1, top: 0, left: 0, icon: "roundRect", itemWidth: 10, itemHeight: 10, itemGap: 14, textStyle: { color: t.muted, fontSize: 12 }, selectedMode: false },
    grid: { left: 4, right: 4, top: groups.length > 1 ? 34 : 18, bottom: 4, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } },
      formatter: (params: { dataIndex: number }[]) => {
        const it = items[params[0].dataIndex];
        let html = `<div style="font-weight:600">${fullDate.format(it.date)} · ${formatNumber(it.count)} Story</div>`;
        groups.forEach((g) => { const n = it.stories.filter((s) => statusGroupKey(s.status) === g.key).length; if (n) html += tipLine(t, resolveColor(g.color), g.label, n, it.count); });
        return html + `<div style="margin-top:6px;color:${t.subtle};font-size:11px">คลิกเพื่อดูรายการของวันนี้</div>`;
      },
    }),
    xAxis: { type: "category", data: items.map((i) => shortDate.format(i.date)), axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.muted, fontSize: 11, hideOverlap: true } },
    yAxis: { type: "value", minInterval: 1, splitNumber: 3, axisLabel: { color: t.subtle, fontSize: 11, fontFamily: t.mono }, splitLine: { lineStyle: { color: t.grid } } },
    series: groups.map((g, gi) => ({
      name: g.label, type: "bar", stack: "d", barMaxWidth: 24, cursor: "pointer",
      itemStyle: { color: resolveColor(g.color), borderColor: t.surface, borderWidth: 1 },
      data: items.map((it) => {
        const n = it.stories.filter((s) => statusGroupKey(s.status) === g.key).length;
        const isTop = !groups.slice(gi + 1).some((h) => it.stories.some((s) => statusGroupKey(s.status) === h.key));
        return { value: n || null, itemStyle: { borderRadius: isTop ? [4, 4, 0, 0] : 0 } };
      }),
    })),
  }), (p) => onPick(p.dataIndex), [items]);
  return <div ref={ref} className="h-[190px] w-full" role="img" aria-label="จำนวน User Story ที่สร้างในแต่ละวัน แยกตามกลุ่มสถานะ" />;
}
