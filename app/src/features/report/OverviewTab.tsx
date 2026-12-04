import { BookOpen, ClipboardList } from "lucide-react";
import { buildProjectStats, type Analysis } from "@/lib/analysis";
import { formatNumber, formatPercent, percent, shortName } from "@/lib/format";
import type { ReportStore } from "@/lib/store";
import { Kpi } from "@/components/report/Kpi";
import { Panel, PanelHead } from "@/components/report/Panel";
import { StatusDonut } from "@/components/report/breakdowns";
import { ProjectBreakdown } from "@/components/report/ProjectBreakdown";

export function OverviewTab({ a, store }: { a: Analysis; store: ReportStore }) {
  if (store.isMultiProjectView) {
    // ทุกโปรเจค = มุมมองเปรียบเทียบ
    const stats = buildProjectStats(a, store.projects, shortName);
    const sum = (k: "brs" | "brDone" | "stories" | "storyDone" | "brUnlinked" | "storyUnlinked") => stats.reduce((t, p) => t + p[k], 0);
    return (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="โปรเจค" value={formatNumber(stats.length)} note="ในไฟล์นี้" />
          <Kpi label="Business Requirement" value={formatNumber(sum("brs"))} note={`Done ${formatPercent(percent(sum("brDone"), sum("brs")))}`} tone="var(--c-cat-7)" />
          <Kpi label="User Story" value={formatNumber(sum("stories"))} note={`Done ${formatPercent(percent(sum("storyDone"), sum("stories")))}`} tone="var(--c-sprint-current)" />
          <Kpi label="ต้องตามต่อ" value={formatNumber(sum("brUnlinked") + sum("storyUnlinked"))} note={`Business Requirement ไม่ผูก Story ${formatNumber(sum("brUnlinked"))} · Story ไม่ผูก Business Requirement ${formatNumber(sum("storyUnlinked"))}`} tone="var(--red)" />
        </div>
        <ProjectBreakdown stats={stats} onSelect={store.setProjectFilter} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <Row
        kpi={<Kpi icon={<ClipboardList className="size-4" />} label="Business Requirement ทั้งหมด" value={formatNumber(a.brs.length)} note="Issue Type: Business Requirement" tone="var(--c-cat-7)" />}
        title="Business Requirement แยกตามสถานะ"
        sub={`จำนวนและเปอร์เซ็นต์จาก Business Requirement ${formatNumber(a.brs.length)} รายการ`}
      >
        <StatusDonut summaries={a.brStatuses} total={a.brs.length} unitLabel="Business Requirement" />
      </Row>
      <Row
        kpi={<Kpi icon={<BookOpen className="size-4" />} label="User Story ทั้งหมด" value={formatNumber(a.stories.length)} note="Issue Type: Story" tone="var(--c-sprint-current)" />}
        title="User Story แยกตามสถานะ"
        sub={`จำนวนและเปอร์เซ็นต์จาก User Story ${formatNumber(a.stories.length)} รายการ`}
      >
        <StatusDonut summaries={a.storyStatuses} total={a.stories.length} unitLabel="User Story" />
      </Row>
    </div>
  );
}

// แถวมาตรฐาน: การ์ด KPI ซ้าย + การ์ดกราฟขวา
export function Row({ kpi, title, sub, children }: { kpi: React.ReactNode; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_2fr]">
      {kpi}
      <Panel className="flex flex-col gap-3">
        <PanelHead title={title} sub={sub} />
        {children}
      </Panel>
    </div>
  );
}
