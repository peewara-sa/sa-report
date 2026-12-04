// Logic ของแท็บ Sprint Spillover — ยกมาจากเวอร์ชันเดิม (buildSprintMoves / computeSprintOverdue)
import type { Issue, Project } from "./dataset";
import { isStrictDoneStatus } from "./status";
import { dateToDay, isoToDay, parseJiraDate, type Day } from "./dates";
import { shortName } from "./format";

export interface SprintStat { num: number; name: string; done: number; carry: number; open: number; carriedIn: number }
export interface Journey { story: Issue; nums: number[]; done: boolean }
export interface Flow { from: number; to: number; count: number }
export interface SprintSeries {
  key: string;
  prefix: string;
  project: string;
  sprintSet: string;
  label: string;
  sprints: SprintStat[];
  flows: Flow[];
  journeys: Journey[];
  movedCount: number;
}

// "[SIN26006-1] Sprint 3" → { prefix: "[SIN26006-1]", num: 3 } · "Sprint#5" → { prefix: "", num: 5 }
export function parseSprintName(name: string) {
  const text = String(name ?? "").trim();
  const match = text.match(/^(.*?)(\d+)\s*$/);
  if (!match) return null;
  const prefix = match[1].replace(/sprint/gi, " ").replace(/[\s#\-_:.]+$/g, "").replace(/\s+/g, " ").trim();
  return { name: text, prefix, key: prefix.toLowerCase(), num: Number(match[2]) };
}

export function buildSprintMoves(stories: Issue[], projects: Project[]) {
  const parsedByStory = stories.map((story) => ({
    story,
    parts: story.sprints.map(parseSprintName).filter((p): p is NonNullable<typeof p> => Boolean(p)),
  }));

  // ชุด Sprint ที่ไม่มี prefix (เช่น Sprint#1) รวมเข้ากับชุดที่มี prefix ถ้ามีชุดเดียวและเลขไม่ชนกัน
  const numsByKey = new Map<string, { prefix: string; nums: Set<number> }>();
  parsedByStory.forEach(({ parts }) => parts.forEach((p) => {
    if (!numsByKey.has(p.key)) numsByKey.set(p.key, { prefix: p.prefix, nums: new Set() });
    numsByKey.get(p.key)!.nums.add(p.num);
  }));
  const prefixed = [...numsByKey.keys()].filter(Boolean);
  let mergeEmptyInto: string | null = null;
  if (numsByKey.has("") && prefixed.length === 1) {
    const target = numsByKey.get(prefixed[0])!.nums;
    if (![...numsByKey.get("")!.nums].some((n) => target.has(n))) mergeEmptyInto = prefixed[0];
  }

  type Raw = { key: string; prefix: string; sprints: Map<number, SprintStat>; flows: Map<string, number>; journeys: Journey[]; projectCounts: Map<string, number> };
  const seriesMap = new Map<string, Raw>();
  const getSeries = (key: string, prefix: string) => {
    if (!seriesMap.has(key)) seriesMap.set(key, { key, prefix, sprints: new Map(), flows: new Map(), journeys: [], projectCounts: new Map() });
    return seriesMap.get(key)!;
  };

  parsedByStory.forEach(({ story, parts }) => {
    const groups = new Map<string, { prefix: string; items: Map<number, string> }>();
    parts.forEach((p) => {
      const key = p.key === "" && mergeEmptyInto ? mergeEmptyInto : p.key;
      if (!groups.has(key)) groups.set(key, { prefix: key === p.key ? p.prefix : numsByKey.get(key)!.prefix, items: new Map() });
      if (!groups.get(key)!.items.has(p.num)) groups.get(key)!.items.set(p.num, p.name);
    });
    groups.forEach((group, key) => {
      const series = getSeries(key, group.prefix);
      const nums = [...group.items.keys()].sort((a, b) => a - b);
      const done = isStrictDoneStatus(story.status);
      nums.forEach((num, index) => {
        if (!series.sprints.has(num)) series.sprints.set(num, { num, name: group.items.get(num)!, done: 0, carry: 0, open: 0, carriedIn: 0 });
        const s = series.sprints.get(num)!;
        const isLast = index === nums.length - 1;
        if (!isLast) s.carry += 1;
        else if (done) s.done += 1;
        else s.open += 1;
        if (index > 0) s.carriedIn += 1;
        if (!isLast) {
          const flowKey = `${num}>${nums[index + 1]}`;
          series.flows.set(flowKey, (series.flows.get(flowKey) || 0) + 1);
        }
      });
      series.journeys.push({ story, nums, done });
      if (story.project) series.projectCounts.set(story.project, (series.projectCounts.get(story.project) || 0) + 1);
    });
  });

  const projectName = (id: string) => shortName(projects.find((p) => p.id === id)?.name || id);
  const series: SprintSeries[] = [...seriesMap.values()].map((s) => {
    // ชื่อโปรเจคของชุด Sprint = โปรเจคที่มี Story อยู่ในชุดนี้มากที่สุด
    const topProject = [...s.projectCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
    const project = topProject ? projectName(topProject) : "";
    const sprintSet = s.prefix || "Sprint (ไม่มี prefix)";
    return {
      key: s.key,
      prefix: s.prefix,
      journeys: s.journeys,
      project,
      sprintSet,
      label: project || sprintSet,
      sprints: [...s.sprints.values()].sort((a, b) => a.num - b.num),
      flows: [...s.flows.entries()]
        .map(([k, count]) => { const [from, to] = k.split(">").map(Number); return { from, to, count }; })
        .sort((a, b) => a.from - b.from || a.to - b.to),
      movedCount: s.journeys.filter((j) => j.nums.length > 1).length,
    };
  }).sort((a, b) => b.movedCount - a.movedCount || b.journeys.length - a.journeys.length || a.label.localeCompare(b.label));

  return { series, storiesWithSprint: parsedByStory.filter((p) => p.parts.length).length };
}

/* ===== วันที่ Start/End ต่อ Sprint (localStorage key เดียวกับเวอร์ชันเดิม) ===== */
export type SprintDates = Record<string, { start: string; end: string }>; // num → ISO
export type AllSprintDates = Record<string, SprintDates>; // series key → dates
export const SPRINT_DATES_KEY = "saReport.sprintDates.v1";

export function loadSprintDates(): AllSprintDates {
  try { return JSON.parse(localStorage.getItem(SPRINT_DATES_KEY) || "null") || {}; } catch { return {}; }
}
export function saveSprintDates(all: AllSprintDates) {
  try { localStorage.setItem(SPRINT_DATES_KEY, JSON.stringify(all)); } catch { /* storage เต็ม/ปิดอยู่ */ }
}

export type OverdueKind = "doneLate" | "openLate" | "onTime" | "pending" | "nodate";
export type OverdueCounts = Record<OverdueKind, number>;
export interface OverdueRow { j: Journey; kind: "doneLate" | "openLate"; baseNum: number; end: Day; finish: Day; estimated: boolean; days: number }
export interface OverdueSprint extends OverdueCounts { num: number; end: Day | null }

const emptyCounts = (): OverdueCounts => ({ doneLate: 0, openLate: 0, onTime: 0, pending: 0, nodate: 0 });

export function computeSprintOverdue(series: SprintSeries, dates: SprintDates, base: "first" | "last", todayDate = new Date()) {
  const endOf = (num: number) => isoToDay(dates[num]?.end);
  const today = dateToDay(todayDate)!;
  const rows: OverdueRow[] = [];
  const counts = emptyCounts();
  const perSprint = new Map<number, OverdueCounts>();
  series.journeys.forEach((j) => {
    const baseNum = base === "last" ? j.nums[j.nums.length - 1] : j.nums[0];
    const lastNum = j.nums[j.nums.length - 1];
    const end = endOf(baseNum);
    let kind: OverdueKind = "nodate";
    let finish: Day | null = null;
    let estimated = false;
    if (end != null) {
      if (j.done) {
        finish = dateToDay(parseJiraDate(j.story.resolved));
        // ไม่มีวัน Resolved: ประมาณว่า Done ตอนจบ Sprint สุดท้ายที่อยู่
        if (finish == null && endOf(lastNum) != null) { finish = endOf(lastNum); estimated = true; }
        if (finish != null) kind = finish > end ? "doneLate" : "onTime";
      } else {
        finish = today;
        kind = today > end ? "openLate" : "pending";
      }
    }
    counts[kind] += 1;
    if (!perSprint.has(baseNum)) perSprint.set(baseNum, emptyCounts());
    perSprint.get(baseNum)![kind] += 1;
    if ((kind === "doneLate" || kind === "openLate") && end != null && finish != null) {
      rows.push({ j, kind, baseNum, end, finish, estimated, days: finish - end });
    }
  });
  rows.sort((a, b) => b.days - a.days || a.j.story.displayId.localeCompare(b.j.story.displayId, "en", { numeric: true }));
  const datedSprints = series.sprints.filter((s) => endOf(s.num) != null).length;
  const sprints: OverdueSprint[] = series.sprints.map((s) => ({ num: s.num, end: endOf(s.num), ...(perSprint.get(s.num) || emptyCounts()) }));
  return { rows, counts, datedSprints, sprints, total: series.journeys.length };
}
