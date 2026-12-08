import { STORY_QUALITY_RULES, type Analysis } from "@/lib/analysis";
import { useState } from "react";
import { LayoutDashboard, List } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IssueListTable } from "@/components/report/IssueListTable";
import { readStorage } from "@/lib/safeStorage";
import { Panel, PanelHead } from "@/components/report/Panel";
import { buildEpicSlots, EpicDonut, ResolutionDonut, StatusDonut } from "@/components/report/breakdowns";
import { UnlinkedKpi } from "@/components/report/lists";
import { StorySprintCard } from "@/components/report/StorySprintCard";
import { CrImpact } from "@/components/report/CrImpact";
import { StoryTimeline } from "@/components/report/StoryTimeline";
import { QualityTable } from "@/components/report/QualityTable";
import { ReleaseContent } from "@/components/report/ReleaseContent";
import { CycleTime } from "@/components/report/CycleTime";

function StoryTabOverview({ a, onToast }: { a: Analysis; onToast: (m: string) => void }) {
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
          <PanelHead title="User Story แยกตาม Epic Link"
            sub={a.storyEpicSummary.available ? `จำนวนและเปอร์เซ็นต์จาก User Story ${formatNumber(total)} รายการ` : "ไม่พบคอลัมน์ Epic Link ในข้อมูล"} />
          <EpicDonut summary={a.storyEpicSummary} total={total} unitLabel="User Story" unitShort="Story" slots={slots} />
        </Panel>
        <CycleTime a={a} hasResolved={a.hasResolved} />
      </div>
      <ReleaseContent a={a} />
      <CrImpact impact={a.crImpact} totalStories={total} />
      <StoryTimeline timeline={a.storyTimeline} />
      <QualityTable kind="story" quality={a.storyQuality} rules={STORY_QUALITY_RULES} onToast={onToast} index={a.issueIndex} showEpic={false} showCr={false} hasEpic={a.hasEpic} />
    </div>
  );
}

// แท็บย่อย: ภาพรวม (การ์ด/กราฟเดิม) | List (ตารางรายการทั้งหมด) · จำแท็บที่เลือกไว้ใน session
export function StoryTab({ a, onToast }: { a: Analysis; onToast: (m: string) => void }) {
  const [view, setViewState] = useState(() => (readStorage("session", "saReport.subTab.story") === "list" ? "list" : "overview"));
  const setView = (v: string) => { setViewState(v); try { sessionStorage.setItem("saReport.subTab.story", v); } catch { /* ignore */ } };
  return (
    <Tabs value={view} onValueChange={setView} className="flex flex-col gap-4">
      <TabsList>
        <TabsTrigger value="overview"><LayoutDashboard />ภาพรวม</TabsTrigger>
        <TabsTrigger value="list"><List />List</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="outline-none"><StoryTabOverview a={a} onToast={onToast} /></TabsContent>
      <TabsContent value="list" className="outline-none"><IssueListTable kind="story" a={a} /></TabsContent>
    </Tabs>
  );
}
