import { useEffect, useState } from "react";
import { Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dayToIso, formatDay, isoToDay } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { SprintDates, SprintSeries } from "@/lib/sprint";
import { DateRangeField, type IsoRange } from "./DateRangeField";

const DEFAULT_LENGTH = 13; // ไม่มี Sprint ก่อนหน้าให้เทียบ = 2 สัปดาห์ (End = Start + 13 วัน)

// ช่วงที่แนะนำสำหรับ Sprint ถัดไป: เริ่มวันถัดจาก End ของ Sprint ก่อน ยาวเท่า Sprint ก่อน
function nextRange(prev: IsoRange | undefined): IsoRange | null {
  const s = isoToDay(prev?.start);
  const e = isoToDay(prev?.end);
  if (e == null) return null;
  const length = s != null && e >= s ? e - s : DEFAULT_LENGTH;
  return { start: dayToIso(e + 1), end: dayToIso(e + 1 + length) };
}

export function SprintDatesDialog({ open, onOpenChange, series, dates, onSave }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  series: SprintSeries;
  dates: SprintDates;
  onSave: (d: SprintDates) => void;
}) {
  const [draft, setDraft] = useState<SprintDates>(dates);
  useEffect(() => { if (open) setDraft(dates); }, [open, dates]);

  const nums = series.sprints.map((s) => s.num);
  const get = (num: number) => (draft[num]?.start && draft[num]?.end ? draft[num] : undefined);
  const set = (num: number, v: IsoRange | undefined) => setDraft((d) => {
    const next = { ...d };
    if (v) next[num] = v; else delete next[num];
    return next;
  });

  // เติม Sprint ที่ว่างต่อจาก Sprint ล่าสุดที่มีวันที่ (ยาวเท่ากัน ต่อกันไปเรื่อย ๆ)
  const canChain = nums.some((n, i) => i > 0 && !get(n) && get(nums[i - 1]));
  function fillChain() {
    setDraft((d) => {
      const next = { ...d };
      nums.forEach((n, i) => {
        if (i === 0 || (next[n]?.start && next[n]?.end)) return;
        const r = nextRange(next[nums[i - 1]]);
        if (r) next[n] = r;
      });
      return next;
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>วันที่ Sprint</DialogTitle>
          <DialogDescription>{series.project ? `${series.project} · ` : ""}{series.sprintSet} · {formatNumber(series.sprints.length)} Sprint</DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex max-h-[min(60vh,520px)] flex-col gap-1 overflow-y-auto px-1">
          <div className="grid grid-cols-[96px_1fr] gap-3 px-1 pb-1 text-[12px] font-semibold text-subtle">
            <span>Sprint</span><span>ช่วงวันที่ (Start – End)</span>
          </div>
          {series.sprints.map((s, i) => {
            const prevNum = nums[i - 1];
            const r = !get(s.num) && i > 0 ? nextRange(get(prevNum)) : null;
            return (
              <div key={s.num} className="grid grid-cols-[96px_1fr] items-center gap-3 rounded-md px-1 py-1 hover:bg-hover/50">
                <span className="flex flex-col leading-tight">
                  <b className="text-[13.5px] font-semibold text-strong">Sprint {s.num}</b>
                  <small className="text-[11.5px] text-subtle">{formatNumber(s.done + s.carry + s.open)} Story</small>
                </span>
                <DateRangeField
                  label={`ช่วงวันที่ของ Sprint ${s.num}`}
                  value={get(s.num)}
                  onChange={(v) => set(s.num, v)}
                  suggestion={r ? { range: r, text: `ต่อจาก Sprint ${prevNum}: ${formatDay(isoToDay(r.start))} – ${formatDay(isoToDay(r.end))}` } : undefined}
                />
              </div>
            );
          })}
        </div>

        <p className="text-[12px] text-subtle">คลิกช่องวันที่ แล้วคลิกวัน Start กับวัน End ในปฏิทิน · Sprint ที่ว่างอยู่จะมีปุ่ม "ต่อจาก Sprint ก่อน" ให้กดเติมได้เลย</p>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => setDraft({})}>ล้างทั้งหมด</Button>
          {canChain && <Button variant="ghost" size="sm" onClick={fillChain} title="เติม Sprint ที่ว่างให้ต่อจาก Sprint ก่อนหน้า ยาวเท่ากัน"><Wand2 />เติมที่เหลือต่อกัน</Button>}
          <span className="flex-1" />
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>ยกเลิก</Button>
          <Button size="sm" onClick={() => { onSave(draft); onOpenChange(false); }}>บันทึก</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
