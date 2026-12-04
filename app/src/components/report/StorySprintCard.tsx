import { useState } from "react";
import type { Analysis } from "@/lib/analysis";
import { chartTooltip, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber, formatPercent, percent } from "@/lib/format";
import { parseSprintName } from "@/lib/sprint";
import { Segmented } from "@/components/ui/segmented";
import { Panel, PanelHead } from "./Panel";
import { DimensionBars } from "./breakdowns";

interface Row { name: string; label: string; unassigned: boolean; current: number; carried: number }

// เรียง Sprint ตามลำดับเวลา: เลข Sprint น้อย → มาก · ชื่อที่ไม่มีเลขและ "ไม่ระบุ Sprint" ไว้ท้าย
function buildRows(a: Analysis): Row[] {
  const current = new Map(a.storySprintSummary.items.map((i) => [i.label, i.count]));
  const all = new Map(a.storySprintAllSummary.items.map((i) => [i.label, i.count]));
  const rows = [...all.keys()].map((name) => {
    const p = parseSprintName(name);
    return {
      name,
      unassigned: name === "ไม่ระบุ Sprint",
      num: p ? p.num : Infinity,
      prefix: p ? p.key : "",
      short: name.replace(/^\[[^\]]*\]\s*/, "").trim() || name,
      current: current.get(name) || 0,
      carried: (all.get(name) || 0) - (current.get(name) || 0),
      label: name,
    };
  });
  rows.sort((x, y) => (Number(x.unassigned) - Number(y.unassigned)) || (x.num - y.num) || x.prefix.localeCompare(y.prefix) || x.name.localeCompare(y.name, "th", { numeric: true }));
  const shortUnique = new Set(rows.map((r) => r.short)).size === rows.length;
  rows.forEach((r) => { r.label = shortUnique ? r.short : r.name; });
  return rows;
}

export function StorySprintCard({ a }: { a: Analysis }) {
  const [mode, setMode] = useState<"current" | "all">("current");
  const isCurrent = mode === "current";
  const total = a.stories.length;
  const summary = isCurrent ? a.storySprintSummary : a.storySprintAllSummary;
  const rows = summary.available && summary.items.length ? buildRows(a) : [];
  const sub = !summary.available
    ? "ไม่พบคอลัมน์ Sprint / Sprint_13 ในข้อมูล"
    : isCurrent
      ? `จาก User Story ${formatNumber(total)} รายการ · นับแต่ละ Story ใน Sprint ล่าสุดที่อยู่`
      : `จาก User Story ${formatNumber(total)} รายการ · Story ที่ถูกยกข้าม Sprint ถูกนับทุก Sprint`;

  return (
    <Panel className="flex flex-col gap-3">
      <PanelHead title="User Story แยกตาม Sprint / Sprint_13" sub={sub}>
        {summary.available && (
          <Segmented label="มุมมอง Sprint" value={mode} onChange={setMode}
            options={[{ value: "current", label: "ปัจจุบัน" }, { value: "all", label: "ทุก Sprint" }]} />
        )}
      </PanelHead>
      {rows.length ? <SprintBars rows={rows} isCurrent={isCurrent} total={total} /> : <DimensionBars summary={summary} total={total} unavailableText="ไม่พบคอลัมน์ Sprint / Sprint_13" ariaLabel="User Story แยกตาม Sprint" />}
    </Panel>
  );
}

function SprintBars({ rows, isCurrent, total }: { rows: Row[]; isCurrent: boolean; total: number }) {
  const { ref } = useEChart((t) => {
    const radius = (top: boolean) => (top ? [4, 4, 0, 0] : 0);
    const visibleTotal = (r: Row) => r.current + (isCurrent ? 0 : r.carried);
    const series: object[] = [{
      name: "อยู่ Sprint นี้ตอนนี้", type: "bar", stack: "s", barMaxWidth: 36, itemStyle: { color: t.current },
      data: rows.map((r) => ({ value: r.current, itemStyle: { color: r.unassigned ? t.none : t.current, borderRadius: radius(isCurrent || !r.carried), borderColor: t.surface, borderWidth: 1 } })),
      label: isCurrent ? { show: true, position: "top", color: t.text, fontFamily: t.mono, fontSize: 11, formatter: (p: { value: number }) => (p.value ? formatNumber(p.value) : "") } : { show: false },
    }];
    if (!isCurrent) series.push({
      name: "ยกไป Sprint อื่นแล้ว", type: "bar", stack: "s", barMaxWidth: 36, itemStyle: { color: t.carry },
      data: rows.map((r) => ({ value: r.carried, itemStyle: { color: t.carry, borderRadius: radius(true), borderColor: t.surface, borderWidth: 1 } })),
      label: { show: true, position: "top", color: t.text, fontFamily: t.mono, fontSize: 11, formatter: (p: { dataIndex: number }) => { const v = visibleTotal(rows[p.dataIndex]); return v ? formatNumber(v) : ""; } },
    });
    return {
      animationDuration: 300,
      textStyle: { fontFamily: t.font },
      grid: { left: 4, right: 4, top: isCurrent ? 22 : 40, bottom: 4, containLabel: true },
      legend: isCurrent ? { show: false } : { show: true, top: 0, left: 0, icon: "roundRect", itemWidth: 10, itemHeight: 10, itemGap: 14, textStyle: { color: t.muted, fontSize: 12 }, selectedMode: false },
      tooltip: chartTooltip(t, {
        trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } },
        formatter: (params: { dataIndex: number }[]) => {
          const r = rows[params[0].dataIndex];
          const line = (color: string, label: string, v: number) => `<div style="display:flex;align-items:center;gap:8px;margin-top:4px"><i style="width:8px;height:8px;border-radius:2px;background:${color}"></i><span style="flex:1">${label}</span><b style="font-family:${t.mono};font-weight:600">${formatNumber(v)}</b><span style="color:${t.muted};font-family:${t.mono}">${formatPercent(percent(v, total))}</span></div>`;
          let html = `<div style="font-weight:600">${escapeHtml(r.name)}</div>`;
          html += line(r.unassigned ? t.none : t.current, "อยู่ Sprint นี้ตอนนี้", r.current);
          if (!isCurrent && !r.unassigned) html += line(t.carry, "ยกไป Sprint อื่นแล้ว", r.carried);
          return html;
        },
      }),
      xAxis: { type: "category", data: rows.map((r) => r.label), axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.muted, fontSize: 11, interval: 0, hideOverlap: true, width: 72, overflow: "truncate" } },
      yAxis: { type: "value", minInterval: 1, splitNumber: 4, axisLabel: { color: t.subtle, fontSize: 11, fontFamily: t.mono }, splitLine: { lineStyle: { color: t.grid } } },
      series,
    };
  }, undefined, [rows, isCurrent, total]);
  return <div ref={ref} className="h-[280px] w-full" role="img" aria-label="กราฟ User Story แยกตาม Sprint" />;
}
