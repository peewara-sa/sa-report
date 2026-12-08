// วิเคราะห์ Mapping / คุณภาพข้อมูล / สรุปตามมิติ — ยกมาจาก analyze() ในเวอร์ชันเดิม
import { normalizeHeader, normalizeKey } from "./columns";
import { classifyRows, isMissingValue, type Dataset, type Issue, type Project } from "./dataset";
import { parseJiraDate } from "./dates";
import { isStrictDoneStatus, statusGroupKey, STATUS_GROUPS } from "./status";

export type Category = "mapped" | "unmapped" | "missing" | "partial";
export interface PrioritySuggestion { level: string; reasons: string[] }
export interface Story extends Issue { valid: string[]; invalid: string[]; category: Category; reason: string; suggestedPriority?: PrioritySuggestion }

/* ===== แนะนำ Priority ให้ User Story ที่ยังไม่ได้ใส่ =====
   1) ตั้งต้นจาก Priority สูงสุดของ BR ที่ Story ผูกอยู่ (ไม่มี BR / BR ไม่มี Priority → Medium)
   2) งานใหญ่ (Story Points ≥ 13 · ถ้าไม่มี Story Points ใช้ Original Estimate ≥ 5 วันทำงาน) → ขยับขึ้น 1 ระดับ เพราะใช้เวลานาน ควรเริ่มก่อน
   3) งานเล็ก (Story Points ≤ 2 · หรือ Original Estimate ≤ 1 วันทำงาน) และไม่มี Priority จาก BR → ขยับลง 1 ระดับ
   ระดับสูงสุดที่แนะนำคือ High และต่ำสุดคือ Low */
const PRIORITY_LADDER = ["Low", "Medium", "High"] as const;
export const PRIORITY_RULE = {
  largePoints: 13, smallPoints: 2,
  largeEstimateDays: 5, smallEstimateDays: 1, hoursPerDay: 8,
};
function priorityRank(value: string) {
  const v = normalizeHeader(value);
  if (!v || isMissingValue(v)) return -1;
  if (/highest|blocker|critical|urgent|high|major/.test(v)) return 2;
  if (/medium|normal/.test(v)) return 1;
  if (/lowest|trivial|low|minor/.test(v)) return 0;
  return -1;
}
function suggestPriority(s: Issue & { valid: string[] }, brById: Map<string, Issue>): PrioritySuggestion {
  const reasons: string[] = [];
  const brRanks = s.valid.map((id) => ({ id: brById.get(id)?.displayId || id, p: brById.get(id)?.priority || "", r: priorityRank(brById.get(id)?.priority || "") }))
    .filter((b) => b.r >= 0).sort((a, b) => b.r - a.r);
  let rank: number;
  if (brRanks.length) {
    rank = brRanks[0].r;
    reasons.push(`Business Requirement ${brRanks[0].id} มี Priority ${brRanks[0].p}`);
  } else {
    rank = 1;
    reasons.push(s.valid.length ? "Business Requirement ที่ผูกอยู่ยังไม่มี Priority จึงตั้งต้นที่ Medium" : "ไม่ได้ผูกกับ Business Requirement จึงตั้งต้นที่ Medium");
  }
  const sp = Number(String(s.storyPoints).replace(/,/g, ""));
  const estSec = Number(String(s.originalEstimate).replace(/,/g, ""));
  const estDays = Number.isFinite(estSec) && estSec > 0 ? estSec / 3600 / PRIORITY_RULE.hoursPerDay : 0;
  const dayFmt = (d: number) => `${Math.round(d * 10) / 10} วันทำงาน`;
  // ใช้ Story Points ก่อน · ไม่มี Story Points ค่อยดู Original Estimate
  const hasSp = Number.isFinite(sp) && sp > 0;
  const large = hasSp ? sp >= PRIORITY_RULE.largePoints : estDays >= PRIORITY_RULE.largeEstimateDays;
  const small = !large && (hasSp ? sp <= PRIORITY_RULE.smallPoints : estDays > 0 && estDays <= PRIORITY_RULE.smallEstimateDays);
  const sizeText = [sp > 0 ? `${sp} Story Point` : "", estDays ? `ประมาณ ${dayFmt(estDays)}` : ""].filter(Boolean).join(" · ");
  if (large) {
    if (rank < 2) { rank += 1; reasons.push(`งานใหญ่ (${sizeText}) ใช้เวลานาน ควรเริ่มก่อน จึงขยับขึ้น 1 ระดับ`); }
    else reasons.push(`งานใหญ่ (${sizeText})`);
  } else if (small && !brRanks.length) {
    rank = Math.max(0, rank - 1);
    reasons.push(`งานเล็ก (${sizeText}) จึงขยับลง 1 ระดับ`);
  } else if (sizeText) {
    reasons.push(`ขนาดงาน ${sizeText}`);
  }
  return { level: PRIORITY_LADDER[rank], reasons };
}

export const STORY_QUALITY_RULES = [
  { code: "priority", label: "ขาด Priority", tableLabel: "Priority" },
  { code: "assignee", label: "ขาด Assignee", tableLabel: "Assignee" },
  { code: "storyPoints", label: "ขาด Story Points", tableLabel: "Story Points" },
  { code: "acceptanceCriteria", label: "ขาด Acceptance Criteria", tableLabel: "Acceptance Criteria" },
] as const;
export const BR_QUALITY_RULES = STORY_QUALITY_RULES.filter((r) => r.code === "priority" || r.code === "assignee");
export type QualityCode = (typeof STORY_QUALITY_RULES)[number]["code"];
export const qualityLabel = (code: QualityCode) => STORY_QUALITY_RULES.find((r) => r.code === code)?.tableLabel || code;

export interface StatusCount { status: string; count: number }
export interface DimensionSummary { available: boolean; items: { label: string; count: number }[] }
export interface QualityResult<T> {
  items: (T & { qualityIssues: QualityCode[] })[];
  counts: Record<string, number>;
  availability: Record<QualityCode, boolean>;
  missingColumns: string[];
}

export function statusSummary(records: { status: string }[]): StatusCount[] {
  const counts = new Map<string, number>();
  records.forEach((r) => counts.set(r.status, (counts.get(r.status) || 0) + 1));
  return [...counts.entries()].map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count || a.status.localeCompare(b.status, "th"));
}

function dimensionSummary<T>(records: T[], pick: (r: T) => string | string[], emptyLabel: string, available = true): DimensionSummary {
  if (!available) return { available: false, items: [] };
  const counts = new Map<string, number>();
  records.forEach((r) => {
    const selected = pick(r);
    const values = Array.isArray(selected) ? selected : [selected];
    const unique = [...new Set(values.map((v) => String(v ?? "").trim()).filter((v) => !isMissingValue(v)))];
    (unique.length ? unique : [emptyLabel]).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  });
  return {
    available: true,
    items: [...counts.entries()].map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "th", { numeric: true })),
  };
}

function buildQuality<T extends Issue>(records: T[], ds: Dataset, rules: readonly { code: QualityCode; tableLabel: string }[]): QualityResult<T> {
  const d = ds.detected;
  const availability: Record<QualityCode, boolean> = {
    assignee: d.assignee >= 0, acceptanceCriteria: d.acceptanceCriteria >= 0, storyPoints: d.storyPoints >= 0, priority: d.priority >= 0,
  };
  const counts: Record<string, number> = Object.fromEntries(rules.map((r) => [r.code, 0]));
  const has = (c: QualityCode) => rules.some((r) => r.code === c);
  const items: QualityResult<T>["items"] = [];
  records.forEach((r) => {
    const issues: QualityCode[] = [];
    (["priority", "assignee", "storyPoints", "acceptanceCriteria"] as const).forEach((c) => {
      if (has(c) && (!availability[c] || isMissingValue(r[c]))) issues.push(c);
    });
    issues.forEach((c) => { counts[c] += 1; });
    if (issues.length) items.push({ ...r, qualityIssues: issues });
  });
  return { items, counts, availability, missingColumns: rules.filter((r) => !availability[r.code]).map((r) => r.tableLabel) };
}

export interface BrWithStories extends Issue { linkedStories: Story[] }
function findBrStatusRecommendations(brs: Issue[], stories: Story[]) {
  const byBr = new Map<string, Story[]>(brs.map((b) => [b.id, []]));
  stories.forEach((s) => s.valid.forEach((id) => byBr.get(id)?.push(s)));
  const withStories: BrWithStories[] = brs.map((b) => ({ ...b, linkedStories: byBr.get(b.id) || [] })).filter((b) => b.linkedStories.length > 0);
  const isInProgress = (s: string) => normalizeHeader(s).replace(/\s+/g, "") === "inprogress";
  const byKey = (a: Issue, b: Issue) => a.displayId.localeCompare(b.displayId, "en", { numeric: true });
  return {
    // ควรเป็น In Progress: Business Requirement ยังไม่เริ่ม (ไม่ใช่กลุ่ม In Progress / Done) แต่มี User Story ผูกแล้ว
    // ไม่ว่า Story จะเป็น Open, In Progress หรือ Resolved · ยกเว้นกรณี Story เป็น Done ครบทุกเรื่อง (ไปอยู่การ์ด "ควรเป็น Done")
    inProgress: withStories.filter((b) => {
      const g = statusGroupKey(b.status);
      return !isInProgress(b.status) && g !== "progress" && g !== "done" && !b.linkedStories.every((s) => isStrictDoneStatus(s.status));
    }).sort(byKey),
    done: withStories.filter((b) => !isStrictDoneStatus(b.status) && b.linkedStories.every((s) => isStrictDoneStatus(s.status))).sort(byKey),
  };
}

export interface TimelineDay { key: string; date: Date; count: number; stories: Story[] }
function buildTimeline(stories: Story[], available: boolean) {
  if (!available) return { available: false, items: [] as TimelineDay[], invalidCount: 0, datedCount: 0 };
  const buckets = new Map<string, TimelineDay>();
  let invalidCount = 0;
  stories.forEach((s) => {
    const date = parseJiraDate(s.created);
    if (!date) { invalidCount += 1; return; }
    const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    const b = buckets.get(key) || { key, date, count: 0, stories: [] };
    b.count += 1;
    b.stories.push(s);
    buckets.set(key, b);
  });
  const items = [...buckets.values()].sort((a, b) => +a.date - +b.date);
  return { available: true, items, invalidCount, datedCount: items.reduce((t, i) => t + i.count, 0) };
}

export interface CrGroup { key: string; summary: string; status: string; stories: Story[]; done: number }
function buildCrImpact(stories: Story[], ds: Dataset, rows: string[][]) {
  const d = ds.detected;
  const rowsByKey = new Map<string, string[]>();
  rows.forEach((row) => { const k = normalizeKey(row[d.key]); if (k) rowsByKey.set(k, row); });
  const groups = new Map<string, CrGroup>();
  const unlinkedWithItems: Story[] = [];
  stories.forEach((s) => {
    if (!s.changeRequests.length) { if (s.changedItems.length) unlinkedWithItems.push(s); return; }
    s.changeRequests.forEach((cr) => {
      if (!groups.has(cr)) {
        const row = rowsByKey.get(cr);
        groups.set(cr, {
          key: cr,
          summary: row && d.summary >= 0 ? String(row[d.summary] ?? "").trim() : "",
          status: row ? String(row[d.status] ?? "").trim() : "",
          stories: [], done: 0,
        });
      }
      groups.get(cr)!.stories.push(s);
    });
  });
  const byKey = (a: Issue, b: Issue) => a.displayId.localeCompare(b.displayId, "en", { numeric: true });
  const list = [...groups.values()]
    .map((g) => ({ ...g, stories: g.stories.sort(byKey), done: g.stories.filter((s) => isStrictDoneStatus(s.status)).length }))
    .sort((a, b) => b.stories.length - a.stories.length || a.key.localeCompare(b.key, "en", { numeric: true }));
  return {
    available: d.changeLink.length > 0 || d.changedItems >= 0,
    groups: list,
    unlinkedWithItems: unlinkedWithItems.sort(byKey),
    affectedCount: new Set(list.flatMap((g) => g.stories.map((s) => s.id))).size,
  };
}

// ดัชนี Issue ทุกแถวในไฟล์ (ทุกโปรเจค ทุกประเภท) ใช้หาชื่อ Epic / Summary ของ Change Request จาก Key
export interface IssueRef { key: string; displayId: string; type: string; summary: string; status: string; epicName: string }
export type IssueIndex = Map<string, IssueRef>;
function buildIssueIndex(ds: Dataset): IssueIndex {
  const d = ds.detected;
  const col = (row: string[], i: number) => (i >= 0 ? String(row[i] ?? "").trim() : "");
  const index: IssueIndex = new Map();
  ds.rows.forEach((row) => {
    const displayId = col(row, d.key);
    const key = normalizeKey(displayId);
    if (!key) return;
    index.set(key, { key, displayId, type: col(row, d.type), summary: col(row, d.summary), status: col(row, d.status), epicName: col(row, d.epicName) });
  });
  return index;
}

export function analyze(ds: Dataset, projectFilter: string) {
  const d = ds.detected;
  const rawStories = classifyRows(ds, "story", projectFilter);
  const brs = classifyRows(ds, "br", projectFilter);
  const brIds = new Set(brs.map((b) => b.id));

  const stories: Story[] = rawStories.map((s) => {
    const valid = s.references.filter((r) => brIds.has(r));
    const invalid = s.references.filter((r) => !brIds.has(r));
    let category: Category;
    let reason: string;
    if (!s.references.length) { category = "unmapped"; reason = "ไม่พบค่าในคอลัมน์ Requirement ที่เลือก"; }
    else if (!invalid.length) { category = "mapped"; reason = "พบ Business Requirement ครบทุกหมายเลข"; }
    else if (valid.length) { category = "partial"; reason = `พบ ${valid.length} Business Requirement และไม่พบ ${invalid.length} Business Requirement`; }
    else { category = "missing"; reason = "หมายเลข Business Requirement ที่อ้างอิงไม่อยู่ในไฟล์ Business Requirement"; }
    return { ...s, valid, invalid, category, reason };
  });
  const brById = new Map(brs.map((b) => [b.id, b]));
  stories.forEach((s) => { if (isMissingValue(s.priority)) s.suggestedPriority = suggestPriority(s, brById); });

  const storyUnlinked = stories.filter((s) => s.valid.length === 0);
  const linked = new Set(stories.flatMap((s) => s.valid));
  const brUnlinked = brs.filter((b) => !linked.has(b.id));
  const doneStories = stories.filter((s) => isStrictDoneStatus(s.status));
  const doneBrs = brs.filter((b) => isStrictDoneStatus(b.status));
  const rows = projectFilter === "all" ? ds.rows : ds.rows.filter((r) => {
    const idx = d.projectKey >= 0 ? d.projectKey : d.projectName;
    return idx >= 0 && String(r[idx] ?? "").trim() === projectFilter;
  });

  return {
    stories,
    brs,
    storyUnlinked,
    brUnlinked,
    doneStories,
    doneBrs,
    storyStatuses: statusSummary(stories),
    brStatuses: statusSummary(brs),
    storyResolutionSummary: dimensionSummary(doneStories, (s) => s.resolution, "ไม่ระบุ Resolution", d.resolution >= 0),
    // Sprint ปัจจุบัน = Sprint สุดท้ายในคอลัมน์ Sprint (Jira เรียงจากเก่าไปใหม่เมื่อ Story ถูกยกข้าม Sprint)
    storySprintSummary: dimensionSummary(stories, (s) => s.sprints.slice(-1), "ไม่ระบุ Sprint", d.sprint.length > 0),
    storySprintAllSummary: dimensionSummary(stories, (s) => s.sprints, "ไม่ระบุ Sprint", d.sprint.length > 0),
    storyFixVersionSummary: dimensionSummary(stories, (s) => s.fixVersions, "ไม่ระบุ Fix Version", d.fixVersion.length > 0),
    storyEpicSummary: dimensionSummary(stories, (s) => s.epicLink, "ไม่ระบุ Epic Link", d.epicLink >= 0),
    brResolutionSummary: dimensionSummary(doneBrs, (b) => b.resolution, "ไม่ระบุ Resolution", d.resolution >= 0),
    brEpicSummary: dimensionSummary(brs, (b) => b.epicLink, "ไม่ระบุ Epic Link", d.epicLink >= 0),
    storyTimeline: buildTimeline(stories, d.created >= 0),
    storyQuality: buildQuality(stories, ds, STORY_QUALITY_RULES),
    brQuality: buildQuality(brs, ds, BR_QUALITY_RULES),
    brStatusRecommendations: findBrStatusRecommendations(brs, stories),
    crImpact: buildCrImpact(stories, ds, rows),
    issueIndex: buildIssueIndex(ds),
    hasEpic: d.epicLink >= 0,
    hasResolved: d.resolved >= 0,
    hasCr: d.changeLink.length > 0,
  };
}
export type Analysis = ReturnType<typeof analyze>;

/* ===== สรุปแยกตามโปรเจค (ภาพรวมเมื่อเลือก "ทุกโปรเจค") ===== */
export function groupStatuses(records: { status: string }[]) {
  const groups = new Map(STATUS_GROUPS.map((g) => [g.key, { ...g, count: 0, statuses: new Map<string, number>() }]));
  records.forEach((r) => {
    const g = groups.get(statusGroupKey(r.status))!;
    g.count += 1;
    g.statuses.set(r.status, (g.statuses.get(r.status) || 0) + 1);
  });
  return [...groups.values()];
}
export type StatusGroupCount = ReturnType<typeof groupStatuses>[number];

export function buildProjectStats(a: Analysis, projects: Project[], shortName: (n: string) => string) {
  const by = <T extends { project: string }>(list: T[]) => {
    const m = new Map<string, T[]>();
    list.forEach((r) => { if (!m.has(r.project)) m.set(r.project, []); m.get(r.project)!.push(r); });
    return (id: string) => m.get(id) || [];
  };
  const stories = by(a.stories), brs = by(a.brs), su = by(a.storyUnlinked), bu = by(a.brUnlinked);
  return projects.map((p) => {
    const s = stories(p.id), b = brs(p.id);
    return {
      id: p.id,
      name: shortName(p.name),
      fullName: p.id !== p.name ? `${p.name} (${p.id})` : p.name,
      stories: s.length,
      brs: b.length,
      storyGroups: groupStatuses(s),
      brGroups: groupStatuses(b),
      storyDone: s.filter((r) => statusGroupKey(r.status) === "done").length,
      brDone: b.filter((r) => statusGroupKey(r.status) === "done").length,
      storyUnlinked: su(p.id).length,
      brUnlinked: bu(p.id).length,
    };
  }).filter((p) => p.stories || p.brs);
}
export type ProjectStat = ReturnType<typeof buildProjectStats>[number];
