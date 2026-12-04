import { useState } from "react";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { qualityLabel, type QualityCode, type QualityResult } from "@/lib/analysis";
import { dateStamp, downloadCsv } from "@/lib/csvExport";
import type { Issue } from "@/lib/dataset";
import { formatNumber } from "@/lib/format";
import { statusColor } from "@/lib/status";
import { JiraKey } from "./JiraKey";
import { Panel, PanelHead } from "./Panel";

export function QualityTable<T extends Issue>({ kind, quality, rules, onToast }: {
  kind: "story" | "br";
  quality: QualityResult<T>;
  rules: readonly { code: QualityCode; label: string }[];
  onToast: (msg: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | QualityCode>("all");
  const unit = kind === "story" ? "User Story" : "Business Requirement";
  const q = query.trim().toLocaleLowerCase("th");
  const rows = quality.items
    .filter((r) => filter === "all" || r.qualityIssues.includes(filter))
    .filter((r) => !q || [r.id, r.summary, r.status, ...r.qualityIssues.map(qualityLabel)].join(" ").toLocaleLowerCase("th").includes(q))
    .sort((a, b) => b.qualityIssues.length - a.qualityIssues.length || a.id.localeCompare(b.id, "en"));

  const sub = quality.missingColumns.length
    ? `ไม่พบคอลัมน์ ${quality.missingColumns.join(", ")} จึงถือว่า ${unit} ทุกเรื่องขาดข้อมูลดังกล่าว`
    : kind === "story" ? "ต้องมี Priority, Assignee, Story Points และ Acceptance Criteria" : "ต้องมี Priority และ Assignee";

  function exportCsv() {
    if (!rows.length) return onToast(`ไม่มี ${unit} ที่ข้อมูลไม่ครบถ้วนตามตัวกรองสำหรับดาวน์โหลด`);
    const data: unknown[][] = kind === "story"
      ? [["User Story", "Summary", "Status", "Assignee", "Priority", "Story Points", "Acceptance Criteria", "Missing Fields"],
        ...rows.map((s) => [s.displayId, s.summary, s.status, s.assignee, s.priority, s.storyPoints, s.acceptanceCriteria ? "มีข้อมูล" : "ไม่มีข้อมูล", s.qualityIssues.map(qualityLabel).join("; ")])]
      : [["Business Requirement", "Summary", "Status", "Assignee", "Priority", "Missing Fields"],
        ...rows.map((b) => [b.displayId, b.summary, b.status, b.assignee, b.priority, b.qualityIssues.map(qualityLabel).join("; ")])];
    downloadCsv(`${kind === "story" ? "story" : "br"}-data-quality-${dateStamp()}.csv`, data);
    onToast(`ดาวน์โหลด ${unit} ที่ข้อมูลไม่ครบถ้วน ${formatNumber(rows.length)} รายการแล้ว`);
  }

  const th = "px-3 py-2.5 text-left text-[12px] font-semibold text-muted-foreground whitespace-nowrap";
  return (
    <Panel className="p-0 md:p-0">
      <div className="flex flex-col gap-3 p-5 md:p-6">
        <PanelHead title={`${unit} ที่ข้อมูลไม่ครบถ้วน`} sub={sub}>
          <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{formatNumber(quality.items.length)} รายการ</span>
        </PanelHead>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหารหัส, Summary หรือสถานะ" aria-label={`ค้นหา ${unit} ที่ข้อมูลไม่ครบถ้วน`} className="pl-9" />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <SelectTrigger className="w-56" aria-label="กรองข้อมูลที่ขาด"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทุกประเภท</SelectItem>
              {rules.map((r) => <SelectItem key={r.code} value={r.code}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportCsv}><Download />ดาวน์โหลดรายการ</Button>
        </div>
      </div>
      {rows.length ? (
        <div className="max-h-[520px] overflow-auto border-t">
          <table className="w-full border-collapse text-[13.5px]">
            <thead className="sticky top-0 z-[1] bg-surface">
              <tr className="border-b">
                <th className={`${th} pl-5`}>{unit}</th><th className={th}>Summary</th><th className={th}>สถานะ</th><th className={`${th} pr-5`}>ข้อมูลที่ขาด</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line-subtle hover:bg-hover/60">
                  <td className="py-2.5 pr-3 pl-5"><JiraKey id={r.displayId} /></td>
                  <td className="max-w-[420px] truncate px-3" title={r.summary}>{r.summary || "—"}</td>
                  <td className="px-3 whitespace-nowrap"><span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: statusColor(r.status) }} />{r.status}</td>
                  <td className="py-2 pr-5 pl-3">
                    <div className="flex flex-wrap gap-1">
                      {r.qualityIssues.map((c) => <span key={c} className="rounded-full bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] px-2 py-0.5 text-[11.5px] font-medium text-strong">{qualityLabel(c)}</span>)}
                    </div>
                  </td>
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
