import { useState } from "react";
import { Braces, Download, Search, X } from "lucide-react";
import { MultiFilter, type FilterOption } from "@/components/ui/multi-filter";
import { completeOptions, useFilterUniverse } from "@/lib/filterUniverse";
import { JqlDialog } from "./JqlDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { qualityLabel, type IssueIndex, type PrioritySuggestion, type QualityCode, type QualityResult } from "@/lib/analysis";
import { Lightbulb } from "lucide-react";
import { priorityRank, statusSortValue, useSort, type SortSpec } from "@/lib/sort";
import { SortTh } from "@/components/ui/sort-header";
import { dateStamp, downloadCsv } from "@/lib/csvExport";
import type { Issue } from "@/lib/dataset";
import { formatNumber, formatPoints } from "@/lib/format";
import { statusColor } from "@/lib/status";
import { JiraKey } from "./JiraKey";
import { CrChips, EpicChip, crText, epicText } from "./IssueRefs";
import { Panel, PanelHead } from "./Panel";

const suggestionOf = (r: Issue) => (r as Issue & { suggestedPriority?: PrioritySuggestion }).suggestedPriority;
const PRIORITY_TONE: Record<string, string> = { High: "var(--red)", Medium: "var(--amber)", Low: "var(--blue)" };

export function QualityTable<T extends Issue>({ kind, quality, rules, onToast, index, showEpic, showCr, hasEpic = false }: {
  kind: "story" | "br";
  hasEpic?: boolean;
  index: IssueIndex;
  showEpic: boolean;
  showCr: boolean;
  quality: QualityResult<T>;
  rules: readonly { code: QualityCode; label: string }[];
  onToast: (msg: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [missingSel, setMissingSel] = useState<string[]>([]);
  const [jqlOpen, setJqlOpen] = useState(false);
  const universe = useFilterUniverse();
  const [statusSel, setStatusSel] = useState<string[]>([]);
  const [resSel, setResSel] = useState<string[]>([]);
  // ตัวเลือก Status / Resolution มาจากข้อมูลจริงของรายการที่ข้อมูลไม่ครบ · ค่าว่าง = "ไม่ระบุ"
  const NONE = "__none__";
  const resOf = (r: Issue) => (r.resolution || "").trim() || NONE;
  const optionsOf = (get: (r: Issue) => string, withColor: boolean): FilterOption[] => {
    const m = new Map<string, number>();
    quality.items.forEach((r) => { const v = get(r); m.set(v, (m.get(v) || 0) + 1); });
    return [...m.entries()].map(([value, count]) => ({ value, count, label: value === NONE ? "ไม่ระบุ" : value, color: withColor ? statusColor(value) : undefined }))
      .sort((a, b) => withColor ? (statusSortValue(a.value) ?? "").localeCompare(statusSortValue(b.value) ?? "") || a.label.localeCompare(b.label) : (a.value === NONE ? 1 : b.value === NONE ? -1 : b.count - a.count));
  };
  // แสดงตัวเลือกครบทุกค่า (จากทั้งไฟล์ + ค่ามาตรฐาน) แม้ในรายการนี้จะมี 0 เรื่อง
  const statusOpts = completeOptions(optionsOf((r) => r.status, true), universe.statuses, (v) => ({ value: v, label: v, count: 0, color: statusColor(v) }))
    .sort((a, b) => (statusSortValue(a.value) ?? "").localeCompare(statusSortValue(b.value) ?? "") || a.label.localeCompare(b.label));
  const resOpts = (() => {
    const base = optionsOf(resOf, false);
    const none = base.filter((o) => o.value === NONE);
    const done = completeOptions(base.filter((o) => o.value !== NONE), universe.resolutions, (v) => ({ value: v, label: v, count: 0 }));
    return [...done, ...(none.length ? none : [{ value: NONE, label: "ไม่ระบุ", count: 0 }])];
  })();
  const unit = kind === "story" ? "User Story" : "Business Requirement";
  const showSuggest = kind === "story" && quality.items.some((r) => suggestionOf(r));
  const q = query.trim().toLocaleLowerCase("th");
  const filtered = quality.items
    .filter((r) => !missingSel.length || r.qualityIssues.some((c) => missingSel.includes(c)))
    .filter((r) => !statusSel.length || statusSel.includes(r.status))
    .filter((r) => !resSel.length || resSel.includes(resOf(r)))
    .filter((r) => !q || [r.id, r.summary, r.status, ...r.qualityIssues.map(qualityLabel), showEpic ? epicText(index, r.epicLink) : "", showCr ? crText(index, r.changeRequests) : ""].join(" ").toLocaleLowerCase("th").includes(q))
    .sort((a, b) => b.qualityIssues.length - a.qualityIssues.length || a.id.localeCompare(b.id, "en"));
  type Row = (typeof filtered)[number];
  const spec: SortSpec<Row> = {
    key: { value: (r) => r.displayId, kind: "key" },
    summary: { value: (r) => r.summary },
    status: { value: (r) => statusSortValue(r.status) },
    missing: { value: (r) => r.qualityIssues.length },
    suggest: { value: (r) => { const sg = suggestionOf(r); return sg ? priorityRank(sg.level) : null; } },
    epic: { value: (r) => epicText(index, r.epicLink) },
    cr: { value: (r) => r.changeRequests.join(" "), kind: "key" },
  };
  const sort = useSort(filtered, spec);
  const rows = sort.sorted;

  const sub = quality.missingColumns.length
    ? `ไม่พบคอลัมน์ ${quality.missingColumns.join(", ")} จึงถือว่า ${unit} ทุกเรื่องขาดข้อมูลดังกล่าว`
    : kind === "story" ? "ต้องมี Priority, Assignee, Story Points และ Acceptance Criteria" : "ต้องมี Priority และ Assignee";
  const suggestNote = "Priority ที่แนะนำ ตั้งต้นจาก Priority ของ Business Requirement ที่ผูกอยู่ แล้วปรับตามขนาดงาน (Story Points / Original Estimate) · เป็นเพียงคำแนะนำ ชี้ที่ป้ายเพื่อดูเหตุผล";

  function exportCsv() {
    if (!rows.length) return onToast(`ไม่มี ${unit} ที่ข้อมูลไม่ครบถ้วนตามตัวกรองสำหรับดาวน์โหลด`);
    // คอลัมน์ Epic / Change Request ต่อท้าย เฉพาะเมื่อไฟล์มีข้อมูลนั้น
    const extraHead = [...(showSuggest ? ["Suggested Priority", "Suggestion Reason"] : []), ...(showEpic ? ["Epic"] : []), ...(showCr ? ["Change Request"] : [])];
    const extra = (r: T) => [
      ...(showSuggest ? [suggestionOf(r)?.level || "", suggestionOf(r)?.reasons.join("; ") || ""] : []),
      ...(showEpic ? [epicText(index, r.epicLink)] : []), ...(showCr ? [crText(index, r.changeRequests)] : []),
    ];
    const data: unknown[][] = kind === "story"
      ? [["User Story", "Summary", "Status", "Assignee", "Priority", "Story Points", "Acceptance Criteria", "Missing Fields", ...extraHead],
        ...rows.map((s) => [s.displayId, s.summary, s.status, s.assignee, s.priority, formatPoints(s.storyPoints), s.acceptanceCriteria ? "มีข้อมูล" : "ไม่มีข้อมูล", s.qualityIssues.map(qualityLabel).join("; "), ...extra(s)])]
      : [["Business Requirement", "Summary", "Status", "Assignee", "Priority", "Missing Fields", ...extraHead],
        ...rows.map((b) => [b.displayId, b.summary, b.status, b.assignee, b.priority, b.qualityIssues.map(qualityLabel).join("; "), ...extra(b)])];
    downloadCsv(`${kind === "story" ? "story" : "br"}-data-quality-${dateStamp()}.csv`, data);
    onToast(`ดาวน์โหลด ${unit} ที่ข้อมูลไม่ครบถ้วน ${formatNumber(rows.length)} รายการแล้ว`);
  }

  const th = "px-3 py-2.5 text-left text-[12px] font-semibold text-muted-foreground whitespace-nowrap";
  return (
    <Panel className="p-0 md:p-0">
      <div className="flex flex-col gap-3 p-5 md:p-6">
        <PanelHead title={`${unit} ที่ข้อมูลไม่ครบถ้วน`} sub={showSuggest ? <>{sub}<span className="mt-0.5 flex items-center gap-1 text-subtle"><Lightbulb className="size-3.5 shrink-0" />{suggestNote}</span></> : sub}>
          <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{formatNumber(quality.items.length)} รายการ</span>
        </PanelHead>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-44 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={showEpic || showCr ? "ค้นหารหัส, Summary, สถานะ, Epic หรือ Change Request" : "ค้นหารหัส, Summary หรือสถานะ"} aria-label={`ค้นหา ${unit} ที่ข้อมูลไม่ครบถ้วน`} className="pl-9" />
          </div>
          <MultiFilter label="ข้อมูลที่ขาด" allLabel="ทุกประเภท" selected={missingSel} onChange={setMissingSel}
            options={rules.map((ru) => ({ value: ru.code, label: ru.label, count: quality.items.filter((it) => it.qualityIssues.includes(ru.code)).length }))} />
          <MultiFilter label="Status" options={statusOpts} selected={statusSel} onChange={setStatusSel} />
          <MultiFilter label="Resolution" options={resOpts} selected={resSel} onChange={setResSel} />
          {(missingSel.length > 0 || statusSel.length > 0 || resSel.length > 0) && (
            <button type="button" onClick={() => { setMissingSel([]); setStatusSel([]); setResSel([]); }} className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-hover hover:text-strong">
              <X className="size-3.5" />ล้างตัวกรอง
            </button>
          )}
          <Button variant="outline" onClick={() => setJqlOpen(true)} disabled={!quality.items.length} title="สร้าง JQL สำหรับเปิดรายการใน Jira"><Braces />สร้าง JQL</Button>
          <Button variant="outline" onClick={exportCsv}><Download />ดาวน์โหลดรายการ</Button>
          <JqlDialog open={jqlOpen} onOpenChange={setJqlOpen} kind={kind} items={quality.items} rules={rules} index={index} hasEpic={hasEpic} initialMissing={missingSel.length === 1 ? (missingSel[0] as QualityCode) : "all"} />
        </div>
      </div>
      {rows.length ? (
        <div className="max-h-[520px] overflow-auto border-t">
          <table className="w-full border-collapse text-[13.5px]">
            <thead className="sticky top-0 z-[1] bg-surface">
              <tr className="border-b">
                <SortTh k="key" sort={sort} className={`${th} pl-5`}>{unit}</SortTh>
                <SortTh k="summary" sort={sort} className={th}>Summary</SortTh>
                <SortTh k="status" sort={sort} className={th}>สถานะ</SortTh>
                <SortTh k="missing" sort={sort} className={th}>ข้อมูลที่ขาด</SortTh>
                {showSuggest && <SortTh k="suggest" sort={sort} className={`${th} ${showEpic || showCr ? "" : "pr-5"}`}>Priority ที่แนะนำ</SortTh>}
                {showEpic && <SortTh k="epic" sort={sort} className={th}>Epic</SortTh>}
                {showCr && <SortTh k="cr" sort={sort} className={`${th} pr-5`}>Change Request</SortTh>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line-subtle hover:bg-hover/60">
                  <td className="py-2.5 pr-3 pl-5"><JiraKey id={r.displayId} /></td>
                  <td className={`${showEpic || showCr ? "max-w-[260px]" : showSuggest ? "max-w-[330px]" : "max-w-[420px]"} truncate px-3`} title={r.summary}>{r.summary || "—"}</td>
                  <td className="px-3 whitespace-nowrap"><span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: statusColor(r.status) }} />{r.status}</td>
                  <td className={`min-w-[240px] py-2 pl-3 ${showEpic || showCr || showSuggest ? "pr-3" : "pr-5"}`}>
                    <div className="flex flex-wrap gap-1">
                      {r.qualityIssues.map((c) => <span key={c} className="rounded-full bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] px-2 py-0.5 text-[11.5px] font-medium text-strong">{qualityLabel(c)}</span>)}
                    </div>
                  </td>
                  {showSuggest && (
                    <td className={`px-3 ${showEpic || showCr ? "" : "pr-5"}`}>
                      {suggestionOf(r) ? <SuggestChip s={suggestionOf(r)!} /> : <span className="text-subtle">—</span>}
                    </td>
                  )}
                  {showEpic && <td className="max-w-[190px] px-3"><EpicChip index={index} epicKey={r.epicLink} /></td>}
                  {showCr && <td className="pr-5 pl-3"><CrChips index={index} keys={r.changeRequests} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="border-t px-6 py-10 text-center text-[13px] text-muted-foreground">ไม่พบ {unit} ที่ข้อมูลไม่ครบถ้วนตามตัวกรอง</div>
      )}
    </Panel>
  );
}

function SuggestChip({ s }: { s: PrioritySuggestion }) {
  const tip = `Priority ที่แนะนำ: ${s.level} (เป็นเพียงคำแนะนำ)\n• ${s.reasons.join("\n• ")}`;
  return (
    <span title={tip} aria-label={tip}
      className="inline-flex cursor-help items-center gap-1.5 rounded-full border border-dashed px-2 py-0.5 text-[12px] font-medium whitespace-nowrap text-strong">
      <i className="size-2 rounded-full" style={{ background: PRIORITY_TONE[s.level] }} />
      แนะนำ {s.level}
    </span>
  );
}
