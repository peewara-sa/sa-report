// Sprint Velocity: แต่ละ Sprint ปิดงานได้กี่ Story Points เทียบกับที่รับเข้ามา · ทีมทำงานได้คงที่ไหม
import { useMemo } from "react";
import { Legend, Panel, PanelHead } from "@/components/report/Panel";
import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber, formatPercent, percent } from "@/lib/format";
import { sprintVelocity } from "@/lib/metrics";
import type { SprintSeries } from "@/lib/sprint";
import { cn } from "@/lib/utils";
import { useSort } from "@/lib/sort";
import { SortTh } from "@/components/ui/sort-header";

const COMMITTED = "var(--c-unassigned)";
const COMPLETED = "var(--c-status-done)";
const oneDec = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 1 });

const STABILITY = {
  steady: { label: "คงที่", note: "ผลงานแต่ละ Sprint แกว่งไม่เกิน 20% ใช้วางแผนได้ดี" },
  moderate: { label: "แกว่งปานกลาง", note: "แกว่ง 20–35% ควรเผื่อเวลาตอนวางแผน" },
  volatile: { label: "แกว่งมาก", note: "แกว่งเกิน 35% ลองดูขนาด Story หรืองานแทรก" },
  few: { label: "ข้อมูลยังน้อย", note: "ต้องมี Sprint ที่จบแล้วอย่างน้อย 3 Sprint" },
};

export function VelocityView({ series }: { series: SprintSeries }) {
  const v = useMemo(() => sprintVelocity(series), [series]);
  const unit = v.usesPoints ? "Story Point" : "Story";
  const last = [...v.rows].reverse().find((r) => !r.ongoing);
  const st = STABILITY[v.stability];
  const sort = useSort(v.rows, {
    num: { value: (r) => r.num },
    committed: { value: (r) => r.committed },
    completed: { value: (r) => r.completed },
    count: { value: (r) => r.completedCount },
    pct: { value: (r) => (r.committed ? r.completed / r.committed : null) },
  });

  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    grid: { left: 0, right: 8, top: 28, bottom: 0, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: t.track, opacity: 0.5 } },
      formatter: (ps: { dataIndex: number }[]) => {
        const r = v.rows[ps[0].dataIndex];
        return `<div style="font-weight:600">Sprint ${r.num}${r.ongoing ? " (ยังไม่จบ)" : ""}</div>`
          + tipLine(t, resolveColor(COMMITTED), `รับเข้า Sprint (${formatNumber(r.committedCount)} Story)`, r.committed)
          + tipLine(t, resolveColor(COMPLETED), `ปิด Done ได้ (${formatNumber(r.completedCount)} Story)`, r.completed)
          + `<div style="margin-top:6px;color:${t.muted}">ปิดได้ ${formatPercent(percent(r.completed, r.committed))} ของที่รับเข้ามา · หน่วย ${escapeHtml(unit)}</div>`;
      },
    }),
    xAxis: {
      type: "category", data: v.rows.map((r) => `Sprint ${r.num}${r.ongoing ? "*" : ""}`), axisTick: { show: false },
      axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.muted, fontSize: 12 },
    },
    yAxis: { type: "value", splitLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.subtle, fontSize: 11, fontFamily: t.mono } },
    series: [
      {
        type: "bar", name: "รับเข้า Sprint", barMaxWidth: 26, barGap: "12%",
        itemStyle: { color: resolveColor(COMMITTED), borderRadius: [4, 4, 0, 0] },
        data: v.rows.map((r) => ({ value: r.committed, itemStyle: { opacity: r.ongoing ? 0.5 : 1 } })),
      },
      {
        type: "bar", name: "ปิด Done ได้", barMaxWidth: 26,
        itemStyle: { color: resolveColor(COMPLETED), borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: "top", color: t.strong, fontFamily: t.mono, fontSize: 12, fontWeight: 600, formatter: (p: { value: number }) => oneDec.format(p.value) },
        data: v.rows.map((r) => ({ value: r.completed, itemStyle: { opacity: r.ongoing ? 0.5 : 1 } })),
        markLine: v.closedCount ? {
          symbol: "none", silent: true,
          lineStyle: { color: t.strong, type: "dashed", width: 1.5 },
          label: { position: "insideEndTop", color: t.strong, fontSize: 11.5, formatter: `เฉลี่ย ${oneDec.format(v.mean)} ${unit}` },
          data: [{ yAxis: v.mean }],
        } : undefined,
      },
    ],
  }), undefined, [v]);

  const stats = [
    { label: `Velocity เฉลี่ย`, value: `${oneDec.format(v.mean)}`, unit, note: `จาก ${formatNumber(v.closedCount)} Sprint ที่จบแล้ว` },
    { label: "ความคงที่", value: st.label, note: v.stability === "few" ? st.note : `แกว่ง ±${oneDec.format(v.cv)}% · ${st.note}`, tone: v.stability },
    { label: "Sprint ล่าสุดที่จบ", value: last ? oneDec.format(last.completed) : "-", unit: last ? unit : "", note: last ? `Sprint ${last.num} · ปิดได้ ${formatPercent(percent(last.completed, last.committed))} ของที่รับเข้ามา` : "ยังไม่มี Sprint ที่จบ" },
  ];

  return (
    <div className="flex flex-col gap-3">
      {!v.usesPoints && (
        <p className="rounded-lg border border-dashed px-4 py-2.5 text-[13px] text-muted-foreground">
          ไฟล์นี้ไม่มี Story Points จึงนับเป็น <b className="text-strong">จำนวน Story</b> ที่ปิด Done ได้แทน
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        {stats.map((s) => (
          <article key={s.label} className="flex min-w-0 flex-col gap-1 rounded-xl border bg-card px-5 py-4">
            <span className="text-[13px] font-semibold text-muted-foreground">{s.label}</span>
            <strong className={cn("font-num text-[30px] leading-tight font-semibold text-strong tabular",
              s.tone === "volatile" && "text-[var(--red-text)]", s.tone === "moderate" && "text-[var(--amber)]")}>
              {s.value}{s.unit && <span className="ml-1.5 text-[15px] font-medium text-muted-foreground">{s.unit}</span>}
            </strong>
            <span className="text-[12px] text-subtle">{s.note}</span>
          </article>
        ))}
      </div>

      <Panel className="flex flex-col gap-3">
        <PanelHead
          title="Sprint Velocity"
          sub={`${series.project || series.sprintSet} · ${unit} ของ Story ที่ปิด Done ใน Sprint นั้น เทียบกับที่อยู่ใน Sprint ทั้งหมด (รวมงานที่ยกมา)${v.missingPoints ? ` · Story ไม่มี Story Point ${formatNumber(v.missingPoints)} เรื่อง (นับเป็น 0)` : ""}`}
        />
        <Legend items={[{ color: COMMITTED, label: `รับเข้า Sprint (${unit})` }, { color: COMPLETED, label: `ปิด Done ได้ (${unit})` }]} />
        <div ref={ref} className="h-[300px] w-full" role="img"
          aria-label={`Velocity ต่อ Sprint: ${v.rows.map((r) => `Sprint ${r.num} ปิดได้ ${r.completed} จาก ${r.committed} ${unit}`).join(", ")}`} />
        {v.rows.some((r) => r.ongoing) && <p className="text-[12px] text-subtle">* Sprint ล่าสุดยังมีงานค้าง ถือว่ายังไม่จบ จึงไม่นำไปคิดค่าเฉลี่ย</p>}
      </Panel>

      <Panel className="p-0 md:p-0">
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b text-left text-[12px] text-muted-foreground">
                <SortTh k="num" sort={sort} className="py-2.5 pr-3 pl-5 font-semibold">Sprint</SortTh>
                <SortTh k="committed" sort={sort} align="right" className="px-3 text-right font-semibold">{`รับเข้า (${unit})`}</SortTh>
                <SortTh k="completed" sort={sort} align="right" className="px-3 text-right font-semibold">{`ปิด Done ได้ (${unit})`}</SortTh>
                <SortTh k="count" sort={sort} align="right" className="px-3 text-right font-semibold">Story ที่ปิดได้</SortTh>
                <SortTh k="pct" sort={sort} align="right" className="pr-5 pl-3 text-right font-semibold">% ปิดได้</SortTh>
              </tr>
            </thead>
            <tbody>
              {sort.sorted.map((r) => (
                <tr key={r.num} className="border-b border-line-subtle">
                  <td className="py-2 pr-3 pl-5 font-semibold text-strong">Sprint {r.num}{r.ongoing && <span className="ml-2 rounded border px-1.5 text-[11px] font-normal text-subtle">ยังไม่จบ</span>}</td>
                  <td className="px-3 text-right tabular">{oneDec.format(r.committed)}</td>
                  <td className="px-3 text-right font-semibold tabular text-strong">{oneDec.format(r.completed)}</td>
                  <td className="px-3 text-right tabular">{formatNumber(r.completedCount)}/{formatNumber(r.committedCount)}</td>
                  <td className="pr-5 pl-3 text-right tabular">{formatPercent(percent(r.completed, r.committed))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
