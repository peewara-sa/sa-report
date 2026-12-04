import { STORY_QUALITY_RULES, type Analysis } from "@/lib/analysis";
import { formatNumber } from "@/lib/format";
import { Panel, PanelHead } from "@/components/report/Panel";
import { buildEpicSlots, DimensionBars, EpicDonut, ResolutionDonut, StatusDonut } from "@/components/report/breakdowns";
import { UnlinkedKpi } from "@/components/report/lists";
import { StorySprintCard } from "@/components/report/StorySprintCard";
import { CrImpact } from "@/components/report/CrImpact";
import { StoryTimeline } from "@/components/report/StoryTimeline";
import { QualityTable } from "@/components/report/QualityTable";

export function StoryTab({ a, onToast }: { a: Analysis; onToast: (m: string) => void }) {
  const total = a.stories.length;
  const slots = buildEpicSlots(a);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <UnlinkedKpi title="User Story ที่ไม่ผูกกับ Business Requirement" items={a.storyUnlinked} total={total} totalLabel="User Story" emptyText="ไม่พบ User Story ที่ไม่ผูกกับ Business Requirement" />
        <Panel className="flex flex-col gap-3">
          <PanelHead title="User Story แยกตามสถานะ" sub={`จำนวนและเปอร์เซ็นต์จาก User Story ${formatNumber(total)} รายการ`} />
          <StatusDonut summaries={a.storyStatuses} total={total} unitLabel="User Story" />
        </Panel>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="flex flex-col gap-3">
          <PanelHead title="User Story สถานะ Done แยกตาม Resolution"
            sub={a.storyResolutionSummary.available ? `จำนวนและเปอร์เซ็นต์จาก User Story สถานะ Done ${formatNumber(a.doneStories.length)} รายการ` : "ไม่พบคอลัมน์ Resolution ในข้อมูล"} />
          <ResolutionDonut summary={a.storyResolutionSummary} total={a.doneStories.length} unitLabel="User Story" />
        </Panel>
        <StorySprintCard a={a} />
        <Panel className="flex flex-col gap-3">
          <PanelHead title="User Story แยกตาม Fix Version"
            sub={a.storyFixVersionSummary.available ? `จาก User Story ${formatNumber(total)} รายการ · หนึ่ง Story อาจมีได้มากกว่าหนึ่ง Fix Version` : "ไม่พบคอลัมน์ Fix Version ในข้อมูล"} />
          <DimensionBars summary={a.storyFixVersionSummary} total={total} unavailableText="ไม่พบคอลัมน์ Fix Version" ariaLabel="User Story แยกตาม Fix Version" />
        </Panel>
        <Panel className="flex flex-col gap-3">
          <PanelHead title="User Story แยกตาม Epic Link"
            sub={a.storyEpicSummary.available ? `จำนวนและเปอร์เซ็นต์จาก User Story ${formatNumber(total)} รายการ` : "ไม่พบคอลัมน์ Epic Link ในข้อมูล"} />
          <EpicDonut summary={a.storyEpicSummary} total={total} unitLabel="User Story" unitShort="Story" slots={slots} />
        </Panel>
      </div>
      <CrImpact impact={a.crImpact} totalStories={total} />
      <StoryTimeline timeline={a.storyTimeline} />
      <QualityTable kind="story" quality={a.storyQuality} rules={STORY_QUALITY_RULES} onToast={onToast} index={a.issueIndex} showEpic={a.hasEpic} showCr={a.hasCr} />
    </div>
  );
}
