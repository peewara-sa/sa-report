import { cn } from "@/lib/utils";

export function Panel({ className, ...props }: React.ComponentProps<"article">) {
  return <article className={cn("rounded-xl border bg-card p-5 md:p-6", className)} {...props} />;
}
export function PanelHead({ title, sub, children, id }: { title: string; sub?: React.ReactNode; children?: React.ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 id={id} className="text-[17px] font-semibold text-strong">{title}</h3>
        {sub && <p className="mt-0.5 text-[13px] text-muted-foreground">{sub}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}
export function Legend({ items }: { items: { color: string; label: string; ribbon?: boolean; value?: React.ReactNode }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted-foreground">
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <i
            className="inline-block size-2.5 rounded-[3px]"
            style={it.ribbon
              ? { background: `color-mix(in srgb, ${it.color} 16%, transparent)`, boxShadow: `inset 0 0 0 1px ${it.color}` }
              : { background: it.color }}
          />
          {it.label}
          {it.value != null && <b className="ml-0.5 font-semibold text-strong tabular">{it.value}</b>}
        </span>
      ))}
    </div>
  );
}
