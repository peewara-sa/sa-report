import { cn } from "@/lib/utils";
import { CountUp } from "@/components/ui/count-up";

export function Kpi({ label, value, note, tone, icon, className }: { label: string; value: string; note?: React.ReactNode; tone?: string; icon?: React.ReactNode; className?: string }) {
  return (
    <article className={cn("relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl border bg-card p-5 md:p-6", className)}>
      {tone && <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: tone }} aria-hidden />}
      <span className="flex items-center gap-2 text-[13.5px] font-semibold text-muted-foreground">{icon}{label}</span>
      <strong className="font-num text-[44px] leading-tight font-semibold text-strong tabular"><CountUp text={value} /></strong>
      {note && <span className="text-[12.5px] text-subtle">{note}</span>}
    </article>
  );
}
