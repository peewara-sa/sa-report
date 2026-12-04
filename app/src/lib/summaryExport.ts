import { BR_QUALITY_RULES, STORY_QUALITY_RULES, type Analysis, type DimensionSummary } from "./analysis";
import { dateStamp, downloadCsv } from "./csvExport";
import { formatPercent, percent } from "./format";

// ไฟล์สรุป CSV — คอลัมน์เดียวกับปุ่ม "ดาวน์โหลดสรุป CSV" ในเวอร์ชันเดิม
export function exportSummary(a: Analysis, fileName: string, projectLabel: string | null) {
  const ts = a.stories.length, tb = a.brs.length;
  const rows: unknown[][] = [["Section", "Item", "Count", "Percent", "Detail"]];
  rows.push(["Metadata", "Source", "", "", fileName]);
  if (projectLabel) rows.push(["Metadata", "Project", "", "", projectLabel]);
  rows.push(["Overview", "User Story ทั้งหมด", ts, formatPercent(percent(ts, ts)), ""]);
  a.storyStatuses.forEach((i) => rows.push(["User Story Status", i.status, i.count, formatPercent(percent(i.count, ts)), ""]));
  rows.push(["Overview", "Business Requirement ทั้งหมด", tb, formatPercent(percent(tb, tb)), ""]);
  a.brStatuses.forEach((i) => rows.push(["Business Requirement Status", i.status, i.count, formatPercent(percent(i.count, tb)), ""]));
  rows.push(["User Story", "ไม่ผูกกับ Business Requirement", a.storyUnlinked.length, formatPercent(percent(a.storyUnlinked.length, ts)), a.storyUnlinked.map((s) => s.displayId).join("; ")]);
  rows.push(["Business Requirement", "ไม่ผูกกับ User Story", a.brUnlinked.length, formatPercent(percent(a.brUnlinked.length, tb)), a.brUnlinked.map((b) => b.displayId).join("; ")]);
  const r = a.brStatusRecommendations;
  rows.push(["Business Requirement Status Recommendation", "ควรเปลี่ยนเป็น In Progress", r.inProgress.length, formatPercent(percent(r.inProgress.length, tb)), r.inProgress.map((b) => b.displayId).join("; ")]);
  rows.push(["Business Requirement Status Recommendation", "ควรเปลี่ยนเป็น Done", r.done.length, formatPercent(percent(r.done.length, tb)), r.done.map((b) => b.displayId).join("; ")]);
  const dim = (section: string, s: DimensionSummary, total: number, unavailable: string) => {
    if (!s.available) return void rows.push([section, "ไม่พบคอลัมน์", "", "", unavailable]);
    if (!s.items.length) return void rows.push([section, "ไม่มีรายการ", 0, formatPercent(0), ""]);
    s.items.forEach((i) => rows.push([section, i.label, i.count, formatPercent(percent(i.count, total)), ""]));
  };
  dim("Done Story by Resolution", a.storyResolutionSummary, a.doneStories.length, "Resolution");
  dim("User Story by Current Sprint", a.storySprintSummary, ts, "Sprint / Sprint_13");
  dim("User Story by Sprint (all, incl. carried over)", a.storySprintAllSummary, ts, "Sprint / Sprint_13");
  dim("User Story by Fix Version", a.storyFixVersionSummary, ts, "Fix Version");
  dim("User Story by Epic Link", a.storyEpicSummary, ts, "Epic Link");
  dim("Done Business Requirement by Resolution", a.brResolutionSummary, a.doneBrs.length, "Resolution");
  dim("Business Requirement by Epic Link", a.brEpicSummary, tb, "Epic Link");
  const tl = a.storyTimeline;
  if (!tl.available) rows.push(["User Story Creation Timeline", "ไม่พบคอลัมน์", "", "", "Created"]);
  else if (!tl.items.length) rows.push(["User Story Creation Timeline", "ไม่มีรายการ", 0, formatPercent(0), ""]);
  else tl.items.forEach((i) => rows.push(["User Story Creation Timeline", i.key, i.count, formatPercent(percent(i.count, ts)), i.stories.map((s) => s.displayId).join("; ")]));
  rows.push(["Story Data Quality", "User Story ที่ข้อมูลไม่ครบถ้วน", a.storyQuality.items.length, formatPercent(percent(a.storyQuality.items.length, ts)), ""]);
  STORY_QUALITY_RULES.forEach((q) => rows.push(["Story Data Quality", q.label, a.storyQuality.counts[q.code], formatPercent(percent(a.storyQuality.counts[q.code], ts)), a.storyQuality.availability[q.code] ? "" : "ไม่พบคอลัมน์ จึงถือว่าทุก User Story ขาดข้อมูล"]));
  rows.push(["Business Requirement Data Quality", "Business Requirement ที่ข้อมูลไม่ครบถ้วน", a.brQuality.items.length, formatPercent(percent(a.brQuality.items.length, tb)), ""]);
  BR_QUALITY_RULES.forEach((q) => rows.push(["Business Requirement Data Quality", q.label, a.brQuality.counts[q.code], formatPercent(percent(a.brQuality.counts[q.code], tb)), a.brQuality.availability[q.code] ? "" : "ไม่พบคอลัมน์ จึงถือว่าทุก Business Requirement ขาดข้อมูล"]));
  downloadCsv(`mapping-summary-${dateStamp()}.csv`, rows);
}
