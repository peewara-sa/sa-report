// การ์ดสรุปแบบต่าง ๆ: สถานะ (donut % Done), Resolution, Epic Link (สีประจำ Epic), มิติทั่วไป (แท่งแนวนอน)
import type { Analysis, DimensionSummary, StatusCount } from "@/lib/analysis";
import { isMissingValue } from "@/lib/dataset";
import { formatNumber, formatPercent, percent } from "@/lib/format";
import { isStrictDoneStatus, statusGroupKey, STATUS_GROUPS } from "@/lib/status";
import { Donut, type Slice } from "./Donut";
import { HBarChart } from "./HBarChart";

const DONUT_TOP = 16; // มีสี --c-cat-1..16 · เกินนี้ค่อยรวมเป็น "อื่น ๆ"
export const isNoneLabel = (label: string) => isMissingValue(label) || /^ไม่ระบุ/.test(label);

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="grid min-h-32 place-items-center text-[13px] text-muted-foreground">{children}</p>;
}

// สถานะ: 1 ชิ้นต่อ 1 สถานะจริงใน Jira (ไม่รวมกลุ่ม) · เรียงตาม workflow · สีตามกลุ่มสถานะ สถานะที่อยู่กลุ่มเดียวกันใช้เฉดอ่อนลง
// ตรงกลาง = % ของสถานะ Done
const SHADES = [0, 38, 60, 75];
export function StatusDonut({ summaries, total, unitLabel }: { summaries: StatusCount[]; total: number; unitLabel: string }) {
  if (!summaries.length) return <Empty>ไม่พบข้อมูลสถานะ</Empty>;
  const slices: Slice[] = STATUS_GROUPS.flatMap((g) =>
    summaries.filter((st) => statusGroupKey(st.status) === g.key && st.count)
      .sort((x, y) => y.count - x.count || x.status.localeCompare(y.status, "en"))
      .map((st, i) => ({
        label: st.status || "ไม่ระบุสถานะ", value: st.count,
        color: i === 0 ? g.color : `color-mix(in srgb, ${g.color} ${100 - SHADES[Math.min(i, SHADES.length - 1)]}%, var(--bg-card))`,
      })));
  const done = summaries.filter((st) => isStrictDoneStatus(st.status)).reduce((t, st) => t + st.count, 0);
  return <Donut slices={slices} total={total} unitLabel={unitLabel} centerValue={formatPercent(percent(done, total))} centerLabel="Done" ariaLabel={`${unitLabel} แยกตามสถานะ`} />;
}

// Resolution: สีหมวดหมู่ --c-cat-N ตามอันดับ · "ไม่ระบุ" เป็นสีเทา · ตรงกลาง = จำนวนที่ Done
export function ResolutionDonut({ summary, total, unitLabel }: { summary: DimensionSummary; total: number; unitLabel: string }) {
  if (!summary.available) return <Empty>ไม่พบคอลัมน์ Resolution</Empty>;
  if (!summary.items.length) return <Empty>ไม่มีรายการสถานะ Done</Empty>;
  const named = summary.items.filter((i) => !isNoneLabel(i.label));
  // แสดงทุกค่า Resolution จริง ไม่รวมเป็น "อื่น ๆ" · เกิน 16 ค่าวนสีซ้ำแบบเฉดอ่อน
  const slices: Slice[] = named.map((i, idx) => {
    const base = `var(--c-cat-${named.length === 7 && idx === 6 ? 15 : (idx % DONUT_TOP) + 1})`;
    return { label: i.label, value: i.count, color: idx < DONUT_TOP ? base : `color-mix(in srgb, ${base} 55%, var(--bg-card))` };
  });
  summary.items.filter((i) => isNoneLabel(i.label)).forEach((i) => slices.push({ label: i.label, value: i.count, color: "var(--c-unassigned)" }));
  return <Donut slices={slices} total={total} unitLabel={unitLabel} centerValue={formatNumber(total)} centerLabel="Done" ariaLabel={`${unitLabel} สถานะ Done แยกตาม Resolution`} />;
}

// สีประจำ Epic: จัดอันดับจากจำนวน BR + Story รวมกัน → --c-cat-N ตามอันดับ ใช้เหมือนกันทั้ง 2 การ์ด
export function buildEpicSlots(a: Analysis) {
  const totals = new Map<string, number>();
  [a.brEpicSummary, a.storyEpicSummary].forEach((s) => {
    if (!s.available) return;
    s.items.forEach((i) => { if (!isNoneLabel(i.label)) totals.set(i.label, (totals.get(i.label) || 0) + i.count); });
  });
  const ranked = [...totals.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "en", { numeric: true }));
  // donut วนเป็นวง ชิ้นสุดท้ายติดกับชิ้นแรก: ถ้ามี 7 Epic ใช้สี 15 แทนสี 7 เพราะสี 7 ใกล้สี 1 เกินไป
  const order = ranked.length === 7 ? [1, 2, 3, 4, 5, 6, 15] : Array.from({ length: DONUT_TOP }, (_, i) => i + 1);
  return new Map(ranked.slice(0, DONUT_TOP).map(([label], idx) => [label, order[idx]]));
}

export function EpicDonut({ summary, total, unitLabel, unitShort, slots }: { summary: DimensionSummary; total: number; unitLabel: string; unitShort: string; slots: Map<string, number> }) {
  if (!summary.available) return <Empty>ไม่พบคอลัมน์ Epic Link</Empty>;
  if (!summary.items.length) return <Empty>ไม่พบข้อมูลสำหรับสรุป</Empty>;
  const named = summary.items.filter((i) => !isNoneLabel(i.label));
  const none = summary.items.filter((i) => isNoneLabel(i.label));
  // เรียงชิ้นตามลำดับสี (ลำดับที่ผ่าน CVD validator) ไม่ใช่ตามจำนวนในการ์ดนี้
  const top = named.filter((i) => slots.has(i.label)).sort((x, y) => slots.get(x.label)! - slots.get(y.label)!);
  const rest = named.filter((i) => !slots.has(i.label));
  const slices: Slice[] = top.map((i) => ({ label: i.label, value: i.count, color: `var(--c-cat-${slots.get(i.label)})`, jiraKey: /^[A-Za-z][A-Za-z0-9_]*-\d+$/.test(i.label.trim()) ? i.label.trim() : undefined }));
  if (rest.length) slices.push({ label: `อื่น ๆ (${formatNumber(rest.length)} Epic)`, value: rest.reduce((t, i) => t + i.count, 0), color: "var(--c-primary)", detail: rest.map((i) => `${i.label} ${formatNumber(i.count)}`).join(", ") });
  none.forEach((i) => slices.push({ label: i.label, value: i.count, color: "var(--c-unassigned)" }));
  return <Donut slices={slices} total={total} unitLabel={unitLabel} centerValue={formatNumber(total)} centerLabel={unitShort} ariaLabel={`สัดส่วน ${unitLabel} ตาม Epic Link`} />;
}

export function DimensionBars({ summary, total, unavailableText, ariaLabel }: { summary: DimensionSummary; total: number; unavailableText: string; ariaLabel: string }) {
  if (!summary.available) return <Empty>{unavailableText}</Empty>;
  if (!summary.items.length) return <Empty>ไม่พบข้อมูลสำหรับสรุป</Empty>;
  return (
    <HBarChart
      total={total}
      ariaLabel={ariaLabel}
      rows={summary.items.map((i) => ({ label: i.label, value: i.count, color: isNoneLabel(i.label) ? "var(--c-unassigned)" : "var(--c-primary)" }))}
    />
  );
}
