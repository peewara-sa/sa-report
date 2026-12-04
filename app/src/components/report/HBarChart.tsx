import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber, formatPercent, percent } from "@/lib/format";

export interface HBarRow { label: string; value: number; color: string; detail?: string }

// แท่งแนวนอน 1 แถวต่อ 1 หมวด (ชื่อซ้าย · จำนวน + % ขวา)
export function HBarChart({ rows, total, ariaLabel }: { rows: HBarRow[]; total: number; ariaLabel: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    grid: { left: 0, right: 0, top: 4, bottom: 4, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "item",
      formatter: (p: { dataIndex: number }) => {
        const r = rows[p.dataIndex];
        let html = `<div style="font-weight:600">${escapeHtml(r.label)}</div>` + tipLine(t, resolveColor(r.color), "จำนวน", r.value, total);
        if (r.detail) html += `<div style="margin-top:6px;color:${t.muted}">${escapeHtml(r.detail)}</div>`;
        return html;
      },
    }),
    xAxis: { type: "value", show: false, max },
    yAxis: [
      { type: "category", inverse: true, data: rows.map((r) => r.label), axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: t.text, fontSize: 12.5, width: 150, overflow: "truncate", align: "left", margin: 158 } },
      { type: "category", inverse: true, position: "right", data: rows.map((r) => r.label), axisLine: { show: false }, axisTick: { show: false },
        axisLabel: {
          margin: 12,
          formatter: (_: string, i: number) => `{n|${formatNumber(rows[i].value)}}{p|${formatPercent(percent(rows[i].value, total))}}`,
          rich: {
            n: { color: t.strong, fontFamily: t.mono, fontSize: 13, fontWeight: 700, width: 34, align: "right" },
            p: { color: t.subtle, fontFamily: t.mono, fontSize: 11, width: 54, align: "right" },
          },
        } },
    ],
    series: [{
      type: "bar", barWidth: 10, showBackground: true, backgroundStyle: { color: t.track, borderRadius: 4 },
      data: rows.map((r) => ({ value: r.value, itemStyle: { color: resolveColor(r.color), borderRadius: 4 } })),
    }],
  }), undefined, [rows, total]);
  return (
    <div className="max-h-[320px] overflow-y-auto">
      <div ref={ref} style={{ height: rows.length * 30 + 12 }} className="w-full" role="img"
        aria-label={`${ariaLabel}: ${rows.map((r) => `${r.label} ${formatNumber(r.value)} (${formatPercent(percent(r.value, total))})`).join(", ")}`} />
    </div>
  );
}
