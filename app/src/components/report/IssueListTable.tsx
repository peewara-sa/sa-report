import { useMemo, useState } from "react";
import { Braces, Download, Search, X } from "lucide-react";
import { JqlDialog } from "./JqlDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MultiFilter } from "@/components/ui/multi-filter";
import { useFilterUniverse } from "@/lib/filterUniverse";
import { SortTh } from "@/components/ui/sort-header";
import { statusSortValue, useSort, type SortSpec } from "@/lib/sort";
import { dateStamp, downloadCsv } from "@/lib/csvExport";
import { isMissingValue, type Issue } from "@/lib/dataset";
import type { Analysis, Story } from "@/lib/analysis";
import { formatNumber, shortName } from "@/lib/format";
import { statusColor } from "@/lib/status";
import { JiraKey } from "./JiraKey";
import { EpicChip, epicText } from "./IssueRefs";
import { Panel, PanelHead } from "./Panel";

// ตาราง List: รายการ User Story / Business Requirement ทั้งหมด · ค้นหา + filter + เรียงคอลัมน์ · Key / Epic / Business Requirement กดเปิด Jira ได้

type ColKey = "key" | "summary" | "sprint" | "fixVersion" | "epic" | "br" | "status" | "resolution" | "assignee";
type FilterKey = "sprint" | "fixVersion" | "epic" | "status" | "resolution" | "assignee";
const NONE = "__none";

interface Row { issue: Issue; sprint: string; fixVersions: string[]; epic: string; epicLabel: string; brs: { id: string; displayId: string }[] }

const COLS: Record<"story" | "br", ColKey[]> = {
  story: ["key", "summary", "sprint", "fixVersion", "epic", "br", "status", "resolution", "assignee"],
  br: ["key", "summary", "epic", "status", "resolution", "assignee"],
};
const FILTER_LABEL: Record<FilterKey, string> = {
  sprint: "Sprint ล่าสุด", fixVersion: "Fix Version", epic: "Epic Link", status: "Status", resolution: "Resolution", assignee: "Assignee",
};

const clean = (v: string) => (isMissingValue(v) ? "" : v.trim());

export function IssueListTable({ kind, a }: { kind: "story" | "br"; a: Analysis }) {
  const unit = kind === "story" ? "User Story" : "Business Requirement";
  const cols = COLS[kind];
  const has = (c: ColKey) => cols.includes(c);
  const index = a.issueIndex;

  const rows = useMemo<Row[]>(() => {
    const brById = new Map(a.brs.map((b) => [b.id, b]));
    const list: Issue[] = kind === "story" ? a.stories : a.brs;
    return list.map((issue) => ({
      issue,
      // Sprint ล่าสุด = Sprint สุดท้ายในคอลัมน์ Sprint (Jira เรียงเก่า → ใหม่)
      sprint: issue.sprints[issue.sprints.length - 1] || "",
      fixVersions: issue.fixVersions,
      epic: clean(issue.epicLink),
      epicLabel: epicText(index, clean(issue.epicLink)),
      brs: kind === "story" ? (issue as Story).valid.map((id) => ({ id, displayId: brById.get(id)?.displayId || id })) : [],
    }));
  }, [a, kind, index]);

  // ตัวเลือกใน filter มาจากข้อมูลจริง · ค่าว่างรวมเป็น "ไม่ระบุ"
  const filterKeys = (["sprint", "fixVersion", "epic", "status", "resolution", "assignee"] as FilterKey[])
    .filter((f) => has(f === "fixVersion" ? "fixVersion" : (f as ColKey)));
  const valuesOf = (r: Row, f: FilterKey): string[] => {
    const v = f === "sprint" ? [r.sprint] : f === "fixVersion" ? r.fixVersions : f === "epic" ? [r.epic]
      : f === "status" ? [r.issue.status] : f === "resolution" ? [r.issue.resolution] : [r.issue.assignee];
    const c = v.map(clean).filter(Boolean);
    return c.length ? c : [NONE];
  };
  const universe = useFilterUniverse();
  const options = useMemo(() => {
    const out = {} as Record<FilterKey, { value: string; label: string; count: number }[]>;
    filterKeys.forEach((f) => {
      const counts = new Map<string, number>();
      rows.forEach((r) => valuesOf(r, f).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1)));
      // ตัวเลือกให้ครบ แม้ไม่มีรายการตรงค่านั้น (จำนวน 0):
      // Status / Resolution = ค่าจากทั้งไฟล์ + ค่ามาตรฐาน · ตัวอื่น = ค่าจากทั้งโปรเจค (Story + Business Requirement)
      const projectIssues: Issue[] = [...a.stories, ...a.brs];
      const extra = f === "status" ? universe.statuses : f === "resolution" ? universe.resolutions
        : projectIssues.flatMap((i) => (f === "sprint" ? [i.sprints[i.sprints.length - 1] || ""] : f === "fixVersion" ? i.fixVersions : f === "epic" ? [i.epicLink] : [i.assignee]).map(clean).filter(Boolean));
      const seen = new Set([...counts.keys()].map((v) => v.toLowerCase()));
      extra.forEach((v) => { if (!seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); counts.set(v, 0); } });
      if (f !== "status" && !counts.has(NONE)) counts.set(NONE, 0);
      const list = [...counts.entries()].map(([value, count]) => ({
        value, count,
        label: value === NONE ? "ไม่ระบุ" : f === "epic" ? epicText(index, value) : value,
      }));
      list.sort((x, y) => (x.value === NONE ? 1 : y.value === NONE ? -1
        : f === "status" ? (statusSortValue(x.value) ?? "").localeCompare(statusSortValue(y.value) ?? "", "th") || x.label.localeCompare(y.label)
        : x.label.localeCompare(y.label, "th", { numeric: true })));
      out[f] = list;
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, kind, universe, a]);

  const [query, setQuery] = useState("");
  const [jqlOpen, setJqlOpen] = useState(false);
  // ตัวกรองแต่ละตัวเลือกได้หลายค่า (OR ภายในตัวกรอง, AND ระหว่างตัวกรอง)
  const [filters, setFilters] = useState<Partial<Record<FilterKey, string[]>>>({});
  const activeFilters = Object.entries(filters).filter(([, v]) => v && v.length) as [FilterKey, string[]][];
  const q = query.trim().toLocaleLowerCase("th");
  const filtered = useMemo(() => rows.filter((r) => {
    if (activeFilters.some(([f, sel]) => !valuesOf(r, f).some((v) => sel.includes(v)))) return false;
    if (!q) return true;
    const text = [r.issue.displayId, r.issue.summary, r.sprint, ...r.fixVersions, r.epicLabel, ...r.brs.map((b) => b.displayId),
      r.issue.status, r.issue.resolution, r.issue.assignee].join(" ").toLocaleLowerCase("th");
    return text.includes(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [rows, q, JSON.stringify(activeFilters)]);

  const spec: SortSpec<Row> = {
    key: { value: (r) => r.issue.displayId, kind: "key" },
    summary: { value: (r) => r.issue.summary },
    sprint: { value: (r) => r.sprint, kind: "key" },
    fixVersion: { value: (r) => r.fixVersions.join(", "), kind: "key" },
    epic: { value: (r) => r.epicLabel },
    br: { value: (r) => r.brs.map((b) => b.displayId).join(" "), kind: "key" },
    status: { value: (r) => statusSortValue(r.issue.status) },
    resolution: { value: (r) => clean(r.issue.resolution) },
    assignee: { value: (r) => clean(r.issue.assignee) },
  };
  const sort = useSort(filtered, spec);
  const shown = sort.sorted;

  function exportCsv() {
    const head: Record<ColKey, string> = {
      key: unit, summary: "Summary", sprint: "Sprint ล่าสุด", fixVersion: "Fix Version", epic: "Epic Link",
      br: "Business Requirement Key", status: "Status", resolution: "Resolution", assignee: "Assignee",
    };
    const cell = (r: Row, c: ColKey) => ({
      key: r.issue.displayId, summary: r.issue.summary, sprint: r.sprint, fixVersion: r.fixVersions.join(", "), epic: r.epicLabel,
      br: r.brs.map((b) => b.displayId).join(", "), status: r.issue.status, resolution: clean(r.issue.resolution), assignee: clean(r.issue.assignee),
    })[c];
    downloadCsv(`${kind === "story" ? "story" : "br"}-list-${dateStamp()}.csv`, [cols.map((c) => head[c]), ...shown.map((r) => cols.map((c) => cell(r, c)))]);
  }

  const th = "px-2.5 py-2.5 text-left text-[12px] font-semibold text-muted-foreground whitespace-nowrap";
  const dash = <span className="text-subtle">—</span>;
  return (
    <Panel className="p-0 md:p-0">
      <div className="flex flex-col gap-3 p-5 md:p-6">
        <PanelHead title={`รายการ ${unit} ทั้งหมด`} sub={`คลิกหัวคอลัมน์เพื่อเรียง · คลิก Key${has("epic") ? ", Epic" : ""}${has("br") ? " หรือ Business Requirement" : ""} เพื่อเปิดใน Jira`}>
          <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">
            {filtered.length === rows.length ? `${formatNumber(rows.length)} รายการ` : `${formatNumber(filtered.length)} จาก ${formatNumber(rows.length)} รายการ`}
          </span>
        </PanelHead>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหา Key, Summary, Sprint, Epic, Assignee..." aria-label={`ค้นหาใน ${unit}`} className="pl-9" />
          </div>
          <Button variant="outline" onClick={() => setJqlOpen(true)} disabled={!shown.length} title="สร้าง JQL จากรายการที่แสดงตามตัวกรองตอนนี้"><Braces />สร้าง JQL</Button>
          <Button variant="outline" onClick={exportCsv} disabled={!shown.length}><Download />ดาวน์โหลดรายการ</Button>
          <JqlDialog open={jqlOpen} onOpenChange={setJqlOpen} mode="list" kind={kind} items={shown.map((r) => r.issue)} index={index} hasEpic={a.hasEpic} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filterKeys.map((f) => (
            <MultiFilter key={f} size="sm" label={FILTER_LABEL[f]} selected={filters[f] || []}
              options={(options[f] || []).map((o) => ({ ...o, color: f === "status" && o.value !== NONE ? statusColor(o.value) : undefined }))}
              onChange={(v) => setFilters((s) => ({ ...s, [f]: v }))} />
          ))}
          {activeFilters.length > 0 && (
            <button type="button" onClick={() => setFilters({})} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-[12.5px] text-muted-foreground hover:bg-hover hover:text-strong">
              <X className="size-3.5" />ล้างตัวกรอง
            </button>
          )}
        </div>
      </div>
      {shown.length ? (
        <div className="max-h-[640px] overflow-auto border-t">
          <table className="w-full border-collapse text-[13px] [&_td]:px-2.5 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5">
            <thead className="sticky top-0 z-[1] bg-surface">
              <tr className="border-b">
                <SortTh k="key" sort={sort} className={`${th} pl-5`}>Key</SortTh>
                <SortTh k="summary" sort={sort} className={th}>Summary</SortTh>
                {has("sprint") && <SortTh k="sprint" sort={sort} className={th}>Sprint ล่าสุด</SortTh>}
                {has("fixVersion") && <SortTh k="fixVersion" sort={sort} className={th}>Fix Version</SortTh>}
                {has("epic") && <SortTh k="epic" sort={sort} className={th}>Epic Link</SortTh>}
                {has("br") && <SortTh k="br" sort={sort} className={`${th} !whitespace-normal`}>Business Requirement</SortTh>}
                <SortTh k="status" sort={sort} className={th}>Status</SortTh>
                <SortTh k="resolution" sort={sort} className={th}>Resolution</SortTh>
                <SortTh k="assignee" sort={sort} className={`${th} pr-5`}>Assignee</SortTh>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.issue.id} className="border-b border-line-subtle align-top hover:bg-hover/60">
                  <td className="py-2.5 pr-3 pl-5"><JiraKey id={r.issue.displayId} /></td>
                  <td className={`${kind === "story" ? "max-w-[170px]" : "max-w-[480px]"} truncate px-3 py-2.5`}>{r.issue.summary || "—"}</td>
                  {has("sprint") && <td className="max-w-[120px] truncate px-3 py-2.5 whitespace-nowrap" title={r.sprint !== shortName(r.sprint) ? r.sprint : undefined}>{r.sprint ? shortName(r.sprint) : dash}</td>}
                  {has("fixVersion") && <td className="max-w-[110px] truncate px-3 py-2.5 whitespace-nowrap">{r.fixVersions.length ? r.fixVersions.join(", ") : dash}</td>}
                  {has("epic") && <td className={`${kind === "story" ? "max-w-[130px]" : "max-w-[240px]"} px-3 py-2`}><EpicChip index={index} epicKey={r.epic} /></td>}
                  {has("br") && (
                    <td className="px-3 py-2.5">
                      {r.brs.length ? (
                        <span className="flex flex-wrap gap-x-2 gap-y-0.5">{r.brs.map((b) => <JiraKey key={b.id} id={b.displayId} className="font-medium" />)}</span>
                      ) : dash}
                    </td>
                  )}
                  <td className={`${kind === "story" ? "max-w-[130px]" : ""} truncate px-3 py-2.5 whitespace-nowrap`}><span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: statusColor(r.issue.status) }} />{r.issue.status || "—"}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{clean(r.issue.resolution) || dash}</td>
                  <td className="max-w-[130px] truncate py-2.5 pr-5 pl-3 whitespace-nowrap">{clean(r.issue.assignee) || dash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="border-t px-6 py-10 text-center text-[13px] text-muted-foreground">ไม่พบ {unit} ตามคำค้นหาหรือตัวกรอง</div>
      )}
    </Panel>
  );
}
