import { cn } from "@/lib/utils";
import { CountUp } from "@/components/ui/count-up";

// การ์ดตัวเลข · warn = ต้องดูแล → กรอบแดงบาง ๆ + พื้นแดงจาง (ไม่มีแถบสีด้านซ้าย / ไม่มีไอคอนเตือน)
export function Kpi({ label, value, note, warn, icon, className }: { label: string; value: string; note?: React.ReactNode; warn?: boolean; icon?: React.ReactNode; className?: string }) {
  return (
    <article className={cn("relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl border p-5 md:p-6", warn ? "warn-card" : "bg-card", className)}>
      <span className="flex items-center gap-2 text-[13.5px] font-semibold text-muted-foreground">{icon}{label}</span>
      <strong className="font-num text-[44px] leading-tight font-semibold text-strong tabular"><CountUp text={value} /></strong>
      {note && <span className="text-[12.5px] text-subtle">{note}</span>}
    </article>
  );
}
