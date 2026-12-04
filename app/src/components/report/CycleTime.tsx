// Cycle Time: Story หนึ่งเรื่องใช้กี่วันจาก Created ถึง Resolved (เฉพาะ Story ที่ Done)
import { useMemo, useState } from "react";
import type { Analysis, Story } from "@/lib/analysis";
import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber } from "@/lib/format";
import { cycleTime } from "@/lib/metrics";
import { JiraKey } from "./JiraKey";
import { Panel, PanelHead } from "./Panel";

const dayFmt = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 1 });
const fmtDays = (d: number) => `${dayFmt.format(d)} วัน`;

export function CycleTime({ a, hasResolved }: { a: Analysis; hasResolved: boolean }) {
  const ct = useMemo(() => cycleTime<Story>(a.doneStories, hasResolved), [a.doneStories, hasResolved]);
  const [bucket, setBucket] = useState<number | null>(null);
  const n = ct.rows.length;

  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    grid: { left: 0, right: 0, top: 22, bottom: 0, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "item",
      formatter: (p: { dataIndex: number }) => {
        const b = ct.buckets[p.dataIndex];
        return `<div style="font-weight:600">${escapeHtml(b.label)}</div>` + tipLine(t, resolveColor("var(--c-primary)"), "Story", b.count, n)
          + `<div style="margin-top:6px;color:${t.muted}">คลิกเพื่อดูรายการ</div>`;
      },
    }),
    xAxis: {
      type: "category", data: ct.buckets.map((b) => b.label), axisTick: { show: false },
      axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.muted, fontSize: 11.5, interval: 0 },
    },
    yAxis: { type: "value", minInterval: 1, splitLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.subtle, fontSize: 11, fontFamily: t.mono } },
    series: [{
      type: "bar", barMaxWidth: 36, cursor: "pointer",
      label: { show: true, position: "top", color: t.strong, fontFamily: t.mono, fontSize: 12, fontWeight: 600, formatter: (p: { value: number }) => (p.value ? formatNumber(p.value) : "") },
      data: ct.buckets.map((b, i) => ({
        value: b.count,
        itemStyle: { color: resolveColor("var(--c-primary)"), opacity: bucket === null || bucket === i ? 1 : 0.35, borderRadius: [4, 4, 0, 0] },
      })),
    }],
  }), (p) => setBucket((cur) => (cur === p.dataIndex ? null : p.dataIndex)), [ct, bucket]);

  const list = bucket === null ? ct.rows.slice(0, 5) : ct.buckets[bucket].stories;
  const sub = !hasResolved
    ? "ไม่พบคอลัมน์ Resolved ในข้อมูล จึงคำนวณ Cycle Time ไม่ได้"
    : `นับจาก Created ถึง Resolved ของ User Story ที่ Done ${formatNumber(n)} เรื่อง${ct.missing ? ` · ไม่มีวันที่ ${formatNumber(ct.missing)} เรื่อง (ไม่นับ)` : ""}`;

  return (
    <Panel className="flex flex-col gap-3">
      <PanelHead title="Cycle Time ของ User Story" sub={sub} />
      {hasResolved && n > 0 ? (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="ค่ากลาง (median)" value={fmtDays(ct.median)} note="ครึ่งหนึ่งเสร็จเร็วกว่านี้" />
            <Stat label="85% เสร็จภายใน" value={fmtDays(ct.p85)} note="ใช้ประมาณกำหนดส่งได้" />
            <Stat label="เฉลี่ย" value={fmtDays(ct.mean)} note={`ช้าสุด ${fmtDays(ct.rows[0].days)}`} />
          </div>
          <div ref={ref} className="h-[200px] w-full" role="img"
            aria-label={`จำนวน Story ตามจำนวนวันที่ใช้: ${ct.buckets.map((b) => `${b.label} ${b.count} เรื่อง`).join(", ")}`} />
          <div className="flex flex-col rounded-lg border bg-surface">
            <div className="flex items-center justify-between border-b px-3.5 py-2 text-[12.5px]">
              <span className="font-semibold text-strong">{bucket === null ? "ใช้เวลานานที่สุด 5 เรื่อง" : `${ct.buckets[bucket].label} · ${formatNumber(list.length)} เรื่อง`}</span>
              {bucket !== null && <button type="button" className="cursor-pointer text-primary hover:underline" onClick={() => setBucket(null)}>ล้างตัวกรอง</button>}
            </div>
            <ul className="flex max-h-[200px] flex-col divide-y divide-line-subtle overflow-y-auto">
              {list.map((r) => (
                <li key={r.story.id} className="flex min-w-0 items-center gap-2 px-3.5 py-1.5 text-[13px]">
                  <JiraKey id={r.story.displayId} />
                  <span className="min-w-0 flex-1 truncate" title={r.story.summary}>{r.story.summary || "ไม่มี Summary"}</span>
                  <span className="shrink-0 font-mono text-[12px] font-semibold text-strong tabular">{fmtDays(r.days)}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="py-6 text-center text-[13px] text-muted-foreground">{hasResolved ? "ยังไม่มี User Story ที่ Done พร้อมวันที่ Created และ Resolved" : "ไฟล์นี้ไม่มีข้อมูล Resolved"}</p>
      )}
    </Panel>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border bg-surface px-3 py-2.5">
      <span className="truncate text-[12px] text-muted-foreground">{label}</span>
      <strong className="font-num text-[22px] leading-tight font-semibold text-strong tabular">{value}</strong>
      <span className="truncate text-[11.5px] text-subtle">{note}</span>
    </div>
  );
}
