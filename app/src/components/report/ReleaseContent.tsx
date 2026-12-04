// Release / Fix Version Content: แต่ละเวอร์ชันมี Story อะไรออกไปบ้าง (แท่งซ้อนตามกลุ่มสถานะ · คลิกเพื่อดูรายการ)
import { useMemo, useState } from "react";
import type { Analysis, Story } from "@/lib/analysis";
import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber } from "@/lib/format";
import { NO_VERSION, releaseContent } from "@/lib/metrics";
import { statusColor, STATUS_GROUPS } from "@/lib/status";
import { cn } from "@/lib/utils";
import { EpicChip } from "./IssueRefs";
import { JiraKey } from "./JiraKey";
import { Legend, Panel, PanelHead } from "./Panel";

export function ReleaseContent({ a }: { a: Analysis }) {
  const available = a.storyFixVersionSummary.available;
  const data = useMemo(() => releaseContent<Story>(a.stories), [a.stories]);
  const items = data.items;
  // ค่าเริ่มต้น: เวอร์ชันล่าสุดที่มี Story
  const latest = [...items].reverse().find((i) => i.version !== NO_VERSION)?.version ?? items[0]?.version ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const current = items.find((i) => i.version === (picked ?? latest)) ?? null;
  const groupsUsed = STATUS_GROUPS.filter((g) => items.some((i) => i.groups[g.key] > 0));
  const usesPoints = a.stories.some((s) => Number(s.storyPoints) > 0);

  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    grid: { left: 0, right: 40, top: 4, bottom: 4, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: t.track, opacity: 0.5 } },
      formatter: (ps: { dataIndex: number }[]) => {
        const it = items[ps[0].dataIndex];
        let html = `<div style="font-weight:600">${escapeHtml(it.version)}</div>`;
        groupsUsed.forEach((g) => { if (it.groups[g.key]) html += tipLine(t, resolveColor(g.color), g.label, it.groups[g.key], it.stories.length); });
        html += `<div style="margin-top:6px;color:${t.muted}">รวม ${formatNumber(it.stories.length)} Story${usesPoints ? ` · ${formatNumber(it.points)} Story Point` : ""} · คลิกเพื่อดูรายการ</div>`;
        return html;
      },
    }),
    xAxis: { type: "value", show: false },
    yAxis: {
      type: "category", inverse: true, data: items.map((i) => i.version), axisLine: { show: false }, axisTick: { show: false },
      axisLabel: {
        color: t.text, fontSize: 12.5, fontFamily: t.mono,
        formatter: (v: string) => (v === (picked ?? latest) ? `{b|${v}}` : v),
        rich: { b: { color: t.strong, fontWeight: 700, fontFamily: t.mono, fontSize: 12.5 } },
      },
    },
    series: groupsUsed.map((g, gi) => ({
      type: "bar", stack: "s", name: g.label, barWidth: 14, cursor: "pointer",
      itemStyle: { color: resolveColor(g.color), borderColor: t.surface, borderWidth: 1 },
      label: gi === groupsUsed.length - 1 ? {
        show: true, position: "right", color: t.strong, fontFamily: t.mono, fontSize: 12, fontWeight: 600,
        formatter: (p: { dataIndex: number }) => formatNumber(items[p.dataIndex].stories.length),
      } : undefined,
      data: items.map((i) => i.groups[g.key]),
    })),
  }), (p) => setPicked(items[p.dataIndex]?.version ?? null), [items, picked, latest]);

  const sub = !available
    ? "ไม่พบคอลัมน์ Fix Version ในข้อมูล"
    : `${formatNumber(data.versionCount)} เวอร์ชัน · เรียงจากเก่าไปใหม่ · หนึ่ง Story อาจอยู่ได้หลายเวอร์ชัน · คลิกแท่งเพื่อดูว่ามีอะไรออกไปบ้าง`;

  return (
    <Panel className="flex flex-col gap-3">
      <PanelHead title="Release / Fix Version Content" sub={sub} />
      {available && items.length > 0 ? (
        <>
          <Legend items={groupsUsed.map((g) => ({ color: g.color, label: g.label }))} />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="max-h-[440px] overflow-y-auto">
              <div ref={ref} style={{ height: items.length * 30 + 12 }} className="w-full" role="img"
                aria-label={`User Story แยกตาม Fix Version: ${items.map((i) => `${i.version} ${i.stories.length} เรื่อง`).join(", ")}`} />
            </div>
            {current && (
              <section className="flex min-h-0 flex-col rounded-lg border bg-surface" aria-live="polite">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-3.5 py-2.5">
                  <h4 className={cn("text-[14px] font-semibold text-strong", current.version !== NO_VERSION && "font-mono")}>{current.version}</h4>
                  <span className="text-[12px] text-muted-foreground tabular">
                    {formatNumber(current.stories.length)} Story · Done {formatNumber(current.done)}/{formatNumber(current.stories.length)}
                    {usesPoints && ` · ${formatNumber(current.points)} Story Point`}
                  </span>
                </div>
                <ul className="flex max-h-[380px] flex-col divide-y divide-line-subtle overflow-y-auto">
                  {current.stories.map((s) => (
                    <li key={s.id} className="flex min-w-0 items-center gap-2 px-3.5 py-2 text-[13px]">
                      <i className="size-2 shrink-0 rounded-full" style={{ background: statusColor(s.status) }} title={s.status} />
                      <JiraKey id={s.displayId} />
                      <span className="min-w-0 flex-1 truncate" title={s.summary}>{s.summary || "ไม่มี Summary"}</span>
                      {a.hasEpic && s.epicLink && <EpicChip index={a.issueIndex} epicKey={s.epicLink} className="hidden max-w-[150px] shrink-0 xl:inline-flex" />}
                      <span className="shrink-0 text-[12px] text-subtle">{s.status}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      ) : (
        <p className="py-6 text-center text-[13px] text-muted-foreground">{available ? "ไม่พบข้อมูลสำหรับสรุป" : "ไฟล์นี้ไม่มีข้อมูล Fix Version"}</p>
      )}
    </Panel>
  );
}
