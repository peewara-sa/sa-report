import { parseDelimited, type ParsedTable } from "./csv";
import { detectColumns, issueTypeRole, normalizeHeader, normalizeKey, type DetectedColumns, type IssueRole } from "./columns";

export interface Dataset extends ParsedTable {
  fileName: string;
  fileSize: number;
  loadedAt: number;
  detected: DetectedColumns;
}

export interface Project { id: string; name: string; count: number }

export interface Issue {
  id: string;
  displayId: string;
  project: string;
  status: string;
  summary: string;
  created: string;
  resolved: string;
  assignee: string;
  priority: string;
  acceptanceCriteria: string;
  storyPoints: string;
  originalEstimate: string;
  resolution: string;
  epicLink: string;
  sprints: string[];
  fixVersions: string[];
  references: string[];
  changeRequests: string[];
  changedItems: ChangedItem[];
}

export interface ChangedItem { name: string; action: string; from: string; to: string; by: string; remark: string }

export function buildDataset(text: string, fileName: string, fileSize: number, loadedAt = Date.now()): Dataset {
  const parsed = parseDelimited(text);
  return { ...parsed, fileName, fileSize, loadedAt, detected: detectColumns(parsed.headers) };
}

export function isMissingValue(value: unknown) {
  const v = normalizeHeader(value);
  return !v || ["none", "unassigned", "null", "n/a", "na", "-"].includes(v);
}

// รวมค่าจากหลายคอลัมน์ (เช่น Sprint, Sprint_13) · ค่าแบบ "...name=Sprint 3,..." ดึงเฉพาะชื่อ
function extractDimensionValues(values: unknown[], kind: "sprint" | "fixVersion") {
  const results: string[] = [];
  values.forEach((value) => {
    const text = String(value ?? "").trim();
    if (!text) return;
    if (kind === "sprint") {
      const names = [...text.matchAll(/(?:^|[,\s])name=([^,\]\r\n]+)/gi)].map((m) => m[1].trim()).filter(Boolean);
      if (names.length) { results.push(...names); return; }
    }
    results.push(...text.split(/\r?\n|;/).map((s) => s.trim()).filter(Boolean));
  });
  return [...new Set(results.filter((v) => !isMissingValue(v)))];
}

function extractReferences(values: unknown[]) {
  const source = values.map((v) => String(v ?? "")).join("\n");
  const jiraKeys = source.match(/[A-Za-z][A-Za-z0-9_]*-\d+/g);
  const candidates = jiraKeys?.length ? jiraKeys : source.split(/[\n,;|]+/).map((s) => s.trim()).filter(Boolean);
  return [...new Set(candidates.map(normalizeKey).filter(Boolean))];
}

export function projectIdOf(d: DetectedColumns, row: string[]) {
  const idx = d.projectKey >= 0 ? d.projectKey : d.projectName;
  return idx >= 0 ? String(row[idx] ?? "").trim() : "";
}

export function listProjects(ds: Dataset): Project[] {
  const d = ds.detected;
  const projects = new Map<string, Project>();
  if (d.projectKey >= 0 || d.projectName >= 0) {
    ds.rows.forEach((row) => {
      if (issueTypeRole(row[d.type]) === "other") return;
      const id = projectIdOf(d, row);
      if (!id) return;
      const name = d.projectName >= 0 ? String(row[d.projectName] ?? "").trim() : "";
      if (!projects.has(id)) projects.set(id, { id, name: name || id, count: 0 });
      projects.get(id)!.count += 1;
    });
  }
  return [...projects.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// แปลงแถวของ Issue Type ที่ต้องการเป็น record (Key ซ้ำ = ใช้แถวหลังสุด เหมือนเดิม)
export function classifyRows(ds: Dataset, role: IssueRole, projectFilter = "all"): Issue[] {
  const d = ds.detected;
  const col = (row: string[], index: number) => (index >= 0 ? String(row[index] ?? "").trim() : "");
  const records = new Map<string, Issue>();
  ds.rows.forEach((row) => {
    if (issueTypeRole(row[d.type]) !== role) return;
    const project = projectIdOf(d, row);
    if (projectFilter !== "all" && project !== projectFilter) return;
    const idRaw = col(row, d.key);
    const id = normalizeKey(idRaw);
    if (!id) return;
    records.set(id, {
      id,
      displayId: idRaw || id,
      project,
      status: col(row, d.status) || "ไม่ระบุสถานะ",
      summary: col(row, d.summary),
      created: col(row, d.created),
      resolved: col(row, d.resolved),
      assignee: col(row, d.assignee),
      priority: col(row, d.priority),
      acceptanceCriteria: col(row, d.acceptanceCriteria),
      storyPoints: col(row, d.storyPoints),
      originalEstimate: col(row, d.originalEstimate),
      resolution: col(row, d.resolution),
      epicLink: col(row, d.epicLink),
      sprints: extractDimensionValues(d.sprint.map((i) => row[i]), "sprint"),
      fixVersions: extractDimensionValues(d.fixVersion.map((i) => row[i]), "fixVersion"),
      references: role === "story" ? extractReferences(d.requirement.map((i) => row[i])) : [],
      changeRequests: extractReferences(d.changeLink.map((i) => row[i])),
      changedItems: role === "story" && d.changedItems >= 0 ? parseChangedItems(row[d.changedItems]) : [],
    });
  });
  return [...records.values()];
}

export function countIssueTypes(ds: Dataset) {
  const counts = { story: 0, br: 0, other: 0 };
  if (ds.detected.type < 0) return counts;
  ds.rows.forEach((row) => { counts[issueTypeRole(row[ds.detected.type])] += 1; });
  return counts;
}

// Changed Item(s) เป็นตาราง Jira wiki: ||No.||Item Name||Action||Previous Version||New Version||Implemented By||Remark||
export function parseChangedItems(value: unknown): ChangedItem[] {
  const text = String(value ?? "").trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tableRows = lines.filter((l) => l.startsWith("|") && !l.startsWith("||"));
  if (!tableRows.length) {
    return lines.some((l) => l.startsWith("||")) ? [] : [{ name: text, action: "", from: "", to: "", by: "", remark: "" }];
  }
  const clean = (v: unknown) => {
    const t = String(v ?? "").replace(/\(Insert "-" for non-version\)/gi, "").trim();
    return t === "-" ? "" : t;
  };
  return tableRows
    .map((l) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()))
    .map((c) => ({ name: clean(c[1]), action: clean(c[2]), from: clean(c[3]), to: clean(c[4]), by: clean(c[5]), remark: clean(c[6]) }))
    // ตัดแถว template ที่ Jira ใส่มาเป็นค่าเริ่มต้น (ยังไม่มีใครกรอก)
    .filter((it) => it.name && !(/^configuration item\s*#\s*1$/i.test(it.name) && /add,\s*modify or delete/i.test(it.action)));
}
