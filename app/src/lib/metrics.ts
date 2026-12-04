// ตัวชี้วัดเพิ่มเติม: Release / Fix Version Content, Cycle Time, Sprint Velocity
import type { Issue } from "./dataset";
import { isMissingValue } from "./dataset";
import { parseJiraDate } from "./dates";
import type { SprintSeries } from "./sprint";
import { isStrictDoneStatus, statusGroupKey, STATUS_GROUPS, type StatusGroupKey } from "./status";

export const storyPoints = (s: Issue) => {
  const n = Number(String(s.storyPoints ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const hasPoints = (s: Issue) => storyPoints(s) > 0;

/* ===== Release / Fix Version Content ===== */
export const NO_VERSION = "ไม่ระบุ Fix Version";
export interface ReleaseItem<T extends Issue> {
  version: string;
  stories: T[];
  groups: Record<StatusGroupKey, number>;
  done: number;
  points: number;
}

// เรียงเวอร์ชันแบบ semver คร่าว ๆ: 0.2.0-alpha.1 < 0.2.0-alpha.2 < 0.2.0 < 0.10.0
export function compareVersion(a: string, b: string) {
  const split = (v: string) => {
    const [core, ...pre] = v.replace(/^v/i, "").split("-");
    return { core: core.split(".").map((x) => Number(x)), pre: pre.join("-") };
  };
  const x = split(a), y = split(b);
  if (x.core.some(Number.isNaN) || y.core.some(Number.isNaN)) return a.localeCompare(b, "en", { numeric: true });
  for (let i = 0; i < Math.max(x.core.length, y.core.length); i++) {
    const d = (x.core[i] ?? 0) - (y.core[i] ?? 0);
    if (d) return d;
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1; // เวอร์ชันจริงมาหลัง pre-release
  if (!y.pre) return -1;
  return x.pre.localeCompare(y.pre, "en", { numeric: true });
}

export function releaseContent<T extends Issue>(stories: T[]) {
  const map = new Map<string, T[]>();
  stories.forEach((s) => {
    const versions = s.fixVersions.filter((v) => !isMissingValue(v));
    (versions.length ? versions : [NO_VERSION]).forEach((v) => {
      if (!map.has(v)) map.set(v, []);
      map.get(v)!.push(s);
    });
  });
  const items: ReleaseItem<T>[] = [...map.entries()].map(([version, list]) => {
    const groups = Object.fromEntries(STATUS_GROUPS.map((g) => [g.key, 0])) as Record<StatusGroupKey, number>;
    list.forEach((s) => { groups[statusGroupKey(s.status)] += 1; });
    return {
      version,
      stories: list.sort((p, q) => p.displayId.localeCompare(q.displayId, "en", { numeric: true })),
      groups,
      done: list.filter((s) => isStrictDoneStatus(s.status)).length,
      points: list.reduce((t, s) => t + storyPoints(s), 0),
    };
  });
  items.sort((p, q) => (p.version === NO_VERSION ? 1 : q.version === NO_VERSION ? -1 : compareVersion(p.version, q.version)));
  return { items, versionCount: items.filter((i) => i.version !== NO_VERSION).length };
}

/* ===== Cycle Time: Created → Resolved ของ Story ที่ Done ===== */
export const CYCLE_BUCKETS = [
  { label: "≤ 7 วัน", max: 7 },
  { label: "8–14 วัน", max: 14 },
  { label: "15–21 วัน", max: 21 },
  { label: "22–30 วัน", max: 30 },
  { label: "31–45 วัน", max: 45 },
  { label: "46–60 วัน", max: 60 },
  { label: "> 60 วัน", max: Infinity },
];
export interface CycleRow<T extends Issue> { story: T; days: number }

const quantile = (sorted: number[], q: number) => {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
};

export function cycleTime<T extends Issue>(doneStories: T[], available: boolean) {
  const rows: CycleRow<T>[] = [];
  let missing = 0;
  doneStories.forEach((s) => {
    const c = parseJiraDate(s.created), r = parseJiraDate(s.resolved);
    if (!c || !r || r < c) { missing += 1; return; }
    rows.push({ story: s, days: (+r - +c) / 864e5 });
  });
  const days = rows.map((r) => r.days).sort((a, b) => a - b);
  const buckets = CYCLE_BUCKETS.map((b, i) => {
    const min = i ? CYCLE_BUCKETS[i - 1].max : -Infinity;
    const items = rows.filter((r) => r.days > min && r.days <= b.max);
    return { label: b.label, count: items.length, stories: items };
  });
  return {
    available,
    rows: rows.sort((a, b) => b.days - a.days),
    missing,
    median: quantile(days, 0.5),
    p85: quantile(days, 0.85),
    mean: days.length ? days.reduce((t, d) => t + d, 0) / days.length : 0,
    buckets,
  };
}
export type CycleResult = ReturnType<typeof cycleTime>;

/* ===== Sprint Velocity: Story Points ที่ปิด Done ได้ในแต่ละ Sprint ===== */
export interface VelocityRow { num: number; name: string; committed: number; completed: number; committedCount: number; completedCount: number; ongoing: boolean }

export function sprintVelocity(series: SprintSeries) {
  // ไม่มี Story Points เลย → นับจำนวน Story แทน
  const usesPoints = series.journeys.some((j) => hasPoints(j.story));
  const measure = (s: Issue) => (usesPoints ? storyPoints(s) : 1);
  const lastNum = series.sprints.length ? series.sprints[series.sprints.length - 1].num : -1;
  const rows: VelocityRow[] = series.sprints.map((sp) => {
    const inSprint = series.journeys.filter((j) => j.nums.includes(sp.num));
    const doneHere = inSprint.filter((j) => j.done && j.nums[j.nums.length - 1] === sp.num);
    return {
      num: sp.num,
      name: sp.name,
      committed: inSprint.reduce((t, j) => t + measure(j.story), 0),
      completed: doneHere.reduce((t, j) => t + measure(j.story), 0),
      committedCount: inSprint.length,
      completedCount: doneHere.length,
      // Sprint ล่าสุดที่ยังมีงานค้าง = น่าจะยังไม่จบ ไม่เอาไปคิดค่าเฉลี่ย
      ongoing: sp.num === lastNum && sp.open > 0,
    };
  });
  const closed = rows.filter((r) => !r.ongoing);
  const vals = closed.map((r) => r.completed);
  const mean = vals.length ? vals.reduce((t, v) => t + v, 0) / vals.length : 0;
  const sd = vals.length > 1 ? Math.sqrt(vals.reduce((t, v) => t + (v - mean) ** 2, 0) / (vals.length - 1)) : 0;
  const cv = mean ? (sd / mean) * 100 : 0;
  const missingPoints = usesPoints ? series.journeys.filter((j) => !hasPoints(j.story)).length : 0;
  return {
    rows, usesPoints, mean, sd, cv, closedCount: closed.length, missingPoints,
    stability: closed.length < 3 ? "few" as const : cv <= 20 ? "steady" as const : cv <= 35 ? "moderate" as const : "volatile" as const,
  };
}
export type VelocityResult = ReturnType<typeof sprintVelocity>;
