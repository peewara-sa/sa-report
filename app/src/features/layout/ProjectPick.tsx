import { ArrowRight, FolderOpen } from "lucide-react";
import { classifyRows } from "@/lib/dataset";
import { formatNumber, shortName } from "@/lib/format";
import type { ReportStore } from "@/lib/store";

// ไฟล์มีหลายโปรเจค: แท็บนี้แสดงทีละโปรเจคเพื่อไม่ให้ข้อมูลปนกัน
export function ProjectPick({ store, tabLabel }: { store: ReportStore; tabLabel: string }) {
  const { dataset, projects, setProjectFilter } = store;
  if (!dataset) return null;
  const stories = classifyRows(dataset, "story");
  const brs = classifyRows(dataset, "br");
  const count = (list: typeof stories, id: string) => list.filter((r) => r.project === id).length;
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center gap-2 py-10 text-center" aria-labelledby="pick-title">
      <FolderOpen className="size-7 text-subtle" aria-hidden />
      <h2 id="pick-title" className="text-[17px] font-semibold text-strong">เลือกโครงการเพื่อดู {tabLabel}</h2>
      <p className="max-w-lg text-[13px] text-muted-foreground">ไฟล์นี้มีหลายโครงการ แท็บนี้จะแสดงทีละโครงการเพื่อไม่ให้ข้อมูลปนกัน</p>
      <div className="mt-4 grid w-full gap-2 sm:grid-cols-2">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.name}
            onClick={() => setProjectFilter(p.id)}
            className="group flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 text-left transition hover:border-primary/50 hover:bg-hover"
          >
            <span className="min-w-0 flex-1">
              <strong className="block truncate font-semibold text-strong">{shortName(p.name)}</strong>
              <span className="text-[12.5px] text-muted-foreground">Business Requirement {formatNumber(count(brs, p.id))} · User Story {formatNumber(count(stories, p.id))}</span>
            </span>
            <ArrowRight className="size-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
        ))}
      </div>
    </section>
  );
}
