import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { JIRA_BROWSE_BASE_URL } from "./JiraKey";
import { escapeHtml, formatNumber, formatPercent, percent } from "@/lib/format";

export interface Slice { label: string; value: number; color: string; detail?: string; sub?: string; jiraKey?: string }

// Donut + legend HTML ด้านขวา · ชี้ที่ legend แล้ว highlight ชิ้นใน donut · ตรงกลางแสดง centerValue / centerLabel
export function Donut({ slices, total, unitLabel, centerValue, centerLabel, ariaLabel }: {
  slices: Slice[]; total: number; unitLabel: string; centerValue: string; centerLabel: string; ariaLabel: string;
}) {
  const { ref, chartRef } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    tooltip: chartTooltip(t, {
      trigger: "item",
      formatter: (p: { dataIndex: number }) => {
        const sl = slices[p.dataIndex];
        let html = `<div style="font-weight:600">${escapeHtml(sl.label)}</div>` + tipLine(t, resolveColor(sl.color), unitLabel, sl.value, total);
        if (sl.detail || sl.sub) html += `<div style="margin-top:6px;max-width:240px;white-space:normal;color:${t.muted}">${escapeHtml(sl.detail || sl.sub)}</div>`;
        return html;
      },
    }),
    graphic: [{
      type: "text", left: "center", top: "middle",
      style: {
        text: `{n|${centerValue}}\n{l|${centerLabel}}`, align: "center",
        rich: {
          n: { fill: t.strong, fontFamily: t.mono, fontSize: 22, fontWeight: 700, lineHeight: 26, align: "center" },
          l: { fill: t.muted, fontSize: 12, lineHeight: 16, align: "center" },
        },
      },
    }],
    series: [{
      type: "pie", radius: ["60%", "88%"], center: ["50%", "50%"], avoidLabelOverlap: false,
      label: { show: false }, labelLine: { show: false },
      itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: 3 },
      emphasis: { scale: true, scaleSize: 4 },
      data: slices.map((sl) => ({ name: sl.label, value: sl.value, itemStyle: { color: resolveColor(sl.color) } })),
    }],
  }), undefined, [slices, total, centerValue, centerLabel]);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[minmax(150px,190px)_minmax(0,460px)]">
      <div ref={ref} className="mx-auto h-[210px] w-full max-w-[220px]" role="img" aria-label={`${ariaLabel}: ${slices.map((s) => `${s.label} ${formatNumber(s.value)}`).join(", ")}`} />
      <ul className="m-0 grid max-h-[260px] list-none gap-0.5 overflow-y-auto p-0 pr-1">
        {slices.map((sl, idx) => (
          <li
            key={sl.label}
            onMouseEnter={() => chartRef.current?.dispatchAction({ type: "highlight", dataIndex: idx })}
            onMouseLeave={() => chartRef.current?.dispatchAction({ type: "downplay", dataIndex: idx })}
            className="grid grid-cols-[10px_minmax(0,1fr)_auto_52px] items-center gap-x-2.5 rounded-md px-1.5 py-1.5 text-[13px] hover:bg-hover"
          >
            <i className="size-2.5 rounded-[3px]" style={{ background: sl.color }} />
            {sl.jiraKey ? (
              <a href={`${JIRA_BROWSE_BASE_URL}${encodeURIComponent(sl.jiraKey)}`} target="_blank" rel="noopener noreferrer"
                className="truncate font-semibold text-[var(--link,var(--accent))] hover:underline">{sl.label}</a>
            ) : (
              <span className="truncate" title={sl.detail ? `${sl.label}: ${sl.detail}` : sl.label}>{sl.label}</span>
            )}
            <strong className="text-right font-mono font-bold text-strong tabular">{formatNumber(sl.value)}</strong>
            <span className="text-right font-mono text-[11.5px] text-subtle tabular">{formatPercent(percent(sl.value, total))}</span>
            {sl.sub && <span className="col-start-2 col-end-[-1] -mt-0.5 truncate text-[11.5px] text-subtle" title={sl.sub}>{sl.sub}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
