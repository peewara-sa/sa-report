import { BR_QUALITY_RULES, type Analysis } from "@/lib/analysis";
import { formatNumber } from "@/lib/format";
import { Panel, PanelHead } from "@/components/report/Panel";
import { buildEpicSlots, EpicDonut, ResolutionDonut, StatusDonut } from "@/components/report/breakdowns";
import { RecommendationList, UnlinkedKpi } from "@/components/report/lists";
import { QualityTable } from "@/components/report/QualityTable";

export function BrTab({ a, onToast }: { a: Analysis; onToast: (m: string) => void }) {
  const total = a.brs.length;
  const slots = buildEpicSlots(a);
  const rec = a.brStatusRecommendations;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <UnlinkedKpi title="Business Requirement ที่ไม่ผูกกับ User Story" items={a.brUnlinked} total={total} totalLabel="Business Requirement" emptyText="ไม่พบ Business Requirement ที่ไม่ผูกกับ User Story" />
        <Panel className="flex flex-col gap-3">
          <PanelHead title="Business Requirement แยกตามสถานะ" sub={`จำนวนและเปอร์เซ็นต์จาก Business Requirement ${formatNumber(total)} รายการ`} />
          <StatusDonut summaries={a.brStatuses} total={total} unitLabel="Business Requirement" />
        </Panel>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="flex flex-col gap-3">
          <PanelHead title="Business Requirement สถานะ Done แยกตาม Resolution"
            sub={a.brResolutionSummary.available ? `จำนวนและเปอร์เซ็นต์จาก Business Requirement สถานะ Done ${formatNumber(a.doneBrs.length)} รายการ` : "ไม่พบคอลัมน์ Resolution ในข้อมูล"} />
          <ResolutionDonut summary={a.brResolutionSummary} total={a.doneBrs.length} unitLabel="Business Requirement" />
        </Panel>
        <Panel className="flex flex-col gap-3">
          <PanelHead title="Business Requirement แยกตาม Epic Link"
            sub={a.brEpicSummary.available ? `จำนวนและเปอร์เซ็นต์จาก Business Requirement ${formatNumber(total)} รายการ` : "ไม่พบคอลัมน์ Epic Link ในข้อมูล"} />
          <EpicDonut summary={a.brEpicSummary} total={total} unitLabel="Business Requirement" unitShort="รายการ" slots={slots} />
        </Panel>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="flex flex-col gap-2">
          <PanelHead title="Business Requirement ที่สถานะควรเป็น In Progress" sub="มี User Story แล้วแต่สถานะของ User Story ยังไม่เป็น Done">
            <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{formatNumber(rec.inProgress.length)} รายการ</span>
          </PanelHead>
          <RecommendationList items={rec.inProgress} emptyText="ไม่พบ Business Requirement ที่ควรเปลี่ยนเป็น In Progress" />
        </Panel>
        <Panel className="flex flex-col gap-2">
          <PanelHead title="Business Requirement ที่สถานะควรเป็น Done" sub="User Story ที่อยู่ภายใต้มีสถานะเป็น Done ทั้งหมดแล้ว">
            <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{formatNumber(rec.done.length)} รายการ</span>
          </PanelHead>
          <RecommendationList items={rec.done} emptyText="ไม่พบ Business Requirement ที่ควรเปลี่ยนเป็น Done" />
        </Panel>
      </div>
      <QualityTable kind="br" quality={a.brQuality} rules={BR_QUALITY_RULES} onToast={onToast} index={a.issueIndex} showEpic={false} showCr={false} hasEpic={a.hasEpic} />
    </div>
  );
}
