import type { ProjectStat } from "@/lib/analysis";
import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber, formatPercent, percent } from "@/lib/format";
import { STATUS_GROUPS } from "@/lib/status";
import { Legend, Panel, PanelHead } from "./Panel";

// แยกตามโปรเจค: 100% stacked bar 2 แถว (BR / Story) ต่อโปรเจค · คลิกชื่อเพื่อดูเฉพาะโปรเจคนั้น
export function ProjectBreakdown({ stats, onSelect }: { stats: ProjectStat[]; onSelect: (id: string) => void }) {
  const legend = STATUS_GROUPS.filter((g) => stats.some((p) => [...p.brGroups, ...p.storyGroups].some((x) => x.key === g.key && x.count)));
  return (
    <Panel className="flex flex-col gap-4">
      <PanelHead title="แยกตามโปรเจค" sub={`สัดส่วนสถานะของ Business Requirement และ User Story ใน ${formatNumber(stats.length)} โปรเจค · ชี้ที่แถบเพื่อดูสถานะจริง · คลิกชื่อโปรเจคเพื่อดูรายงานเฉพาะโปรเจคนั้น`} />
      <Legend items={legend.map((g) => ({ color: g.color, label: g.label }))} />
      <div className="flex flex-col divide-y divide-line-subtle">
        {stats.map((p) => (
          <section key={p.id} className="py-3 first:pt-0">
            <button type="button" onClick={() => onSelect(p.id)} title={`${p.fullName} · คลิกเพื่อดูเฉพาะโปรเจคนี้`}
              className="cursor-pointer text-[14px] font-semibold text-strong underline-offset-4 hover:text-primary hover:underline">{p.name}</button>
            <ProjectStack p={p} />
          </section>
        ))}
      </div>
    </Panel>
  );
}

function ProjectStack({ p }: { p: ProjectStat }) {
  const rowsData = [
    { label: "Business Requirement", total: p.brs, done: p.brDone, groups: p.brGroups },
    { label: "User Story", total: p.stories, done: p.storyDone, groups: p.storyGroups },
  ];
  const keys = STATUS_GROUPS.filter((g) => rowsData.some((r) => r.groups.find((x) => x.key === g.key)!.count));
  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    grid: { left: 0, right: 0, top: 2, bottom: 2, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "axis", axisPointer: { type: "none" },
      formatter: (params: { dataIndex: number }[]) => {
        const r = rowsData[params[0].dataIndex];
        let html = `<div style="font-weight:600">${r.label} · ${formatNumber(r.total)} รายการ</div>`;
        r.groups.filter((g) => g.count).forEach((g) => {
          html += tipLine(t, resolveColor(g.color), g.label, g.count, r.total);
          const detail = [...g.statuses.entries()].sort((a, b) => b[1] - a[1]).map(([st, n]) => `${st} ${formatNumber(n)}`).join(", ");
          if (detail && detail !== `${g.label} ${formatNumber(g.count)}`) html += `<div style="margin:1px 0 0 16px;color:${t.muted};font-size:11px">${escapeHtml(detail)}</div>`;
        });
        return html;
      },
    }),
    xAxis: { type: "value", show: false, max: 100 },
    yAxis: [
      { type: "category", inverse: true, data: rowsData.map((r) => r.label), axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { margin: 198, align: "left", formatter: (v: string, i: number) => `{l|${v}}{n|${formatNumber(rowsData[i].total)}}`,
          rich: { l: { color: t.muted, fontSize: 12.5, width: 150 }, n: { color: t.strong, fontFamily: t.mono, fontSize: 14, fontWeight: 700, width: 34, align: "right" } } } },
      { type: "category", inverse: true, position: "right", data: rowsData.map((r) => r.label), axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { margin: 14, formatter: (_: string, i: number) => (rowsData[i].total ? `{b|${formatPercent(percent(rowsData[i].done, rowsData[i].total))}} {d|Done}` : "–"),
          rich: { b: { color: t.strong, fontFamily: t.mono, fontSize: 12, fontWeight: 700 }, d: { color: t.muted, fontSize: 11.5 } } } },
    ],
    series: keys.map((g) => ({
      name: g.label, type: "bar", stack: "p", barWidth: 14,
      itemStyle: { color: resolveColor(g.color), borderColor: t.surface, borderWidth: 1 },
      data: rowsData.map((r) => { const c = r.groups.find((x) => x.key === g.key)!.count; return { value: r.total ? percent(c, r.total) : 0, count: c }; }),
      label: { show: true, position: "inside", color: g.key === "todo" ? "#1f2328" : "#fff", fontFamily: t.mono, fontSize: 10.5, fontWeight: 600,
        formatter: (prm: { value: number; data: { count: number } }) => (prm.value >= 7 ? formatNumber(prm.data.count) : "") },
    })),
  }), undefined, [p]);
  return <div ref={ref} className="h-[72px] w-full" role="img" aria-label={rowsData.map((r) => `${r.label} ${formatNumber(r.total)} รายการ`).join(" · ")} />;
}
