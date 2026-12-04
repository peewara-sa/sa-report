import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { formatDay } from "@/lib/dates";
import { escapeHtml, formatNumber } from "@/lib/format";
import type { OverdueRow, OverdueSprint } from "@/lib/sprint";

const PARTS = [
  { key: "doneLate", name: "Done เกินกำหนด", color: "var(--c-sprint-carry)" },
  { key: "openLate", name: "เกินกำหนด · ยังไม่ Done", color: "var(--c-status-blocked)" },
  { key: "onTime", name: "Done ทันกำหนด", color: "var(--c-status-done)" },
  { key: "pending", name: "ยังไม่ถึงกำหนด", color: "var(--c-status-progress)" },
] as const;

// stacked bar ต่อ Sprint: Done เกิน / ยังไม่ Done เกิน / Done ทัน / ยังไม่ถึงกำหนด
export function OverdueBySprintChart({ sprints, pick, onPick }: { sprints: OverdueSprint[]; pick: number | null; onPick: (num: number) => void }) {
  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    grid: { left: 8, right: 8, top: 18, bottom: 4, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { color: t.track, opacity: 0.5 } },
      formatter: (items: { dataIndex: number }[]) => {
        const s = sprints[items[0].dataIndex];
        const total = PARTS.reduce((sum, p) => sum + s[p.key], 0);
        const head = `<b>Sprint ${s.num}</b> <span style="color:${t.muted}">${s.end != null ? `End ${formatDay(s.end)}` : "ยังไม่ใส่วันที่"}</span>`;
        return head + PARTS.map((p) => tipLine(t, resolveColor(p.color), p.name, s[p.key], total)).join("");
      },
    }),
    xAxis: {
      type: "category",
      data: sprints.map((s) => `Sprint ${s.num}`),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: t.axis } },
      axisLabel: {
        color: (_: unknown, i: number) => (pick == null || sprints[i]?.num === pick ? t.text : t.subtle),
        fontSize: 11.5,
        fontWeight: (_: unknown, i: number) => (sprints[i]?.num === pick ? 700 : 400),
      },
    },
    yAxis: { type: "value", minInterval: 1, axisLabel: { color: t.muted, fontSize: 11, fontFamily: t.mono }, splitLine: { lineStyle: { color: t.grid } } },
    series: [
      ...PARTS.map((p) => ({
        type: "bar", stack: "s", name: p.name, barMaxWidth: 40, cursor: "pointer",
        itemStyle: { color: resolveColor(p.color) },
        data: sprints.map((s) => ({ value: s[p.key] || 0, itemStyle: { opacity: pick == null || s.num === pick ? 1 : 0.3 } })),
      })),
      {
        // label "เกิน" บนยอดแท่งเสมอ แม้ชิ้นบนสุดเป็น 0
        type: "bar", stack: "s", silent: true, data: sprints.map(() => 0), itemStyle: { color: "transparent" },
        label: {
          show: true, position: "top", color: t.strong, fontSize: 11, fontWeight: 600, fontFamily: t.mono,
          formatter: (prm: { dataIndex: number }) => { const s = sprints[prm.dataIndex]; const late = s.doneLate + s.openLate; return late ? `${late}` : ""; },
        },
      },
    ],
  }), (p) => { const s = sprints[p.dataIndex]; if (s) onPick(s.num); }, [sprints, pick]);
  return <div ref={ref} className="h-[200px] w-full" role="img" aria-label="กราฟจำนวน Story ที่เกินกำหนดและทันกำหนดของแต่ละ Sprint" />;
}

// แท่งแนวนอน: Story ละแท่ง = จำนวนวันที่เกิน End ของ Sprint
export function OverdueDaysChart({ rows, onPick }: { rows: OverdueRow[]; onPick: (key: string) => void }) {
  const colorOf = (kind: OverdueRow["kind"]) => (kind === "openLate" ? "var(--c-status-blocked)" : "var(--c-sprint-carry)");
  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    grid: { left: 8, right: 64, top: 8, bottom: 26, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "item",
      formatter: (p: { dataIndex: number }) => {
        const r = rows[p.dataIndex];
        const s = r.j.story;
        const title = `<b>${escapeHtml(s.displayId)}</b> <span style="color:${t.muted}">${escapeHtml(s.status)}</span><div style="max-width:300px;white-space:normal;color:${t.muted};margin-top:2px">${escapeHtml(s.summary || "")}</div>`;
        const line = (k: string, v: string) => `<div style="display:flex;gap:12px;margin-top:4px"><span style="flex:1">${k}</span><b style="font-family:${t.mono};font-weight:600">${v}</b></div>`;
        return title
          + line(`End ของ Sprint ${r.baseNum}`, formatDay(r.end))
          + line(r.kind === "openLate" ? "วันนี้ (ยังไม่ Done)" : r.estimated ? "Done ราว ๆ (ไม่มี Resolved)" : "Resolved", formatDay(r.finish))
          + line("เกินมา", `${formatNumber(r.days)} วัน`)
          + line("เส้นทาง Sprint", r.j.nums.join(" → "));
      },
    }),
    xAxis: {
      type: "value", minInterval: 1, name: "วัน", nameLocation: "end", nameGap: 8,
      nameTextStyle: { color: t.muted, fontSize: 11 },
      axisLabel: { color: t.muted, fontSize: 11, fontFamily: t.mono },
      splitLine: { lineStyle: { color: t.grid } },
    },
    yAxis: {
      type: "category", inverse: true, data: rows.map((r) => r.j.story.displayId),
      axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } },
      axisLabel: { color: t.text, fontSize: 11.5, fontFamily: t.mono },
    },
    series: [{
      type: "bar", barMaxWidth: 14, cursor: "pointer",
      data: rows.map((r) => ({ value: r.days, itemStyle: { color: resolveColor(colorOf(r.kind)), borderRadius: [0, 3, 3, 0] } })),
      label: { show: true, position: "right", color: t.muted, fontSize: 11, fontFamily: t.mono, formatter: (p: { value: number; dataIndex: number }) => `+${p.value} วัน${rows[p.dataIndex].estimated ? " ~" : ""}` },
    }],
  }), (p) => { const key = rows[p.dataIndex]?.j.story.displayId; if (key) onPick(key); }, [rows]);
  return (
    <div className="max-h-[460px] overflow-y-auto">
      <div ref={ref} style={{ height: Math.max(140, rows.length * 26 + 44) }} className="w-full" role="img" aria-label="กราฟจำนวนวันที่ Story เกินกำหนด Sprint" />
    </div>
  );
}
