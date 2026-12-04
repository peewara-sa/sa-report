// Traceability Board — ยกมาจาก renderTraceability() เวอร์ชันเดิม + เพิ่ม Epic / Change Request บนการ์ด และตัวกรอง Epic
import { useMemo, useState } from "react";
import {
  AlertTriangle, BookOpen, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, ChevronsDownUp, ChevronsUpDown,
  ClipboardList, Equal, Link2Off, Minus, Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { JiraKey } from "@/components/report/JiraKey";
import { CrChips, EpicChip, epicName } from "@/components/report/IssueRefs";
import { Panel, PanelHead } from "@/components/report/Panel";
import type { Analysis, IssueIndex, Story } from "@/lib/analysis";
import { normalizeHeader } from "@/lib/columns";
import type { Issue } from "@/lib/dataset";
import { formatNumber, shortName } from "@/lib/format";
import { isStrictDoneStatus, statusColor } from "@/lib/status";
import { cn } from "@/lib/utils";

type Filter = "all" | "br-empty" | "story-orphan";
const ORPHAN_KEY = "__orphans__";
const NO_EPIC = "__none__";
const byKey = (x: Issue, y: Issue) => x.displayId.localeCompare(y.displayId, "en", { numeric: true });

interface Refs { index: IssueIndex; showEpic: boolean; showCr: boolean }

export function TraceTab({ a }: { a: Analysis }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [epic, setEpic] = useState<string>("all");
  // บอร์ดใหญ่ (> 300 Story) ย่อทุกแถวไว้ก่อน เหมือนเดิม
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(a.stories.length > 300 ? a.brs.map((b) => b.id) : []));
  const refs: Refs = { index: a.issueIndex, showEpic: a.hasEpic, showCr: a.hasCr };

  const storiesByBr = useMemo(() => {
    const m = new Map<string, Story[]>(a.brs.map((b) => [b.id, []]));
    a.stories.forEach((s) => s.valid.forEach((id) => m.get(id)?.push(s)));
    m.forEach((list) => list.sort(byKey));
    return m;
  }, [a]);

  // รายการ Epic สำหรับตัวกรอง (จาก BR และ Story)
  const epics = useMemo(() => {
    if (!a.hasEpic) return [];
    const counts = new Map<string, number>();
    [...a.brs, ...a.stories].forEach((i) => { if (i.epicLink) counts.set(i.epicLink, (counts.get(i.epicLink) || 0) + 1); });
    return [...counts.entries()]
      .map(([key, count]) => ({ key, count, name: epicName(a.issueIndex, key) }))
      .sort((x, y) => (x.name || x.key).localeCompare(y.name || y.key, "th", { numeric: true }));
  }, [a]);

  const q = query.trim().toLowerCase();
  const matches = (item: Issue) => {
    if (epic !== "all" && (epic === NO_EPIC ? !!item.epicLink : item.epicLink !== epic)) return false;
    if (!q) return true;
    const extra = refs.showEpic && item.epicLink ? [item.epicLink, epicName(refs.index, item.epicLink)] : [];
    return [item.displayId, item.summary, item.assignee, item.status, ...extra, ...item.changeRequests].some((v) => String(v || "").toLowerCase().includes(q));
  };
  const filtering = !!q || epic !== "all";

  const rows: { key: string; br: Issue | null; stories: Story[] }[] = [];
  if (filter !== "story-orphan") {
    [...a.brs].sort(byKey).forEach((br) => {
      const linked = storiesByBr.get(br.id) || [];
      if (filter === "br-empty" && linked.length) return;
      let visible = linked;
      if (filtering && !matches(br)) {
        visible = linked.filter(matches);
        if (!visible.length) return;
      }
      rows.push({ key: br.id, br, stories: visible });
    });
  }
  if (filter !== "br-empty") {
    let orphans = a.storyUnlinked.slice().sort(byKey);
    if (filtering) orphans = orphans.filter(matches);
    if (orphans.length) rows.push({ key: ORPHAN_KEY, br: null, stories: orphans });
  }
  const shownBr = rows.filter((r) => r.br).length;
  const shownStories = rows.reduce((t, r) => t + r.stories.length, 0);

  const toggle = (key: string) => setCollapsed((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  const allCollapsed = rows.length > 0 && rows.every((r) => collapsed.has(r.key));
  const setAll = (collapse: boolean) => setCollapsed(collapse ? new Set(rows.map((r) => r.key)) : new Set());

  return (
    <Panel className="flex flex-col gap-4">
      <PanelHead
        title="Traceability Board"
        sub={`Business Requirement ${formatNumber(a.brs.length)} รายการ · User Story ${formatNumber(a.stories.length)} รายการ · BR ที่ยังไม่มี Story ${formatNumber(a.brUnlinked.length)} · Story ที่ไม่ผูก BR ${formatNumber(a.storyUnlinked.length)}`}
      >
        <Button variant="outline" size="sm" onClick={() => setAll(!allCollapsed)} disabled={!rows.length}>
          {allCollapsed ? <ChevronsUpDown /> : <ChevronsDownUp />}{allCollapsed ? "ขยายทั้งหมด" : "ย่อทั้งหมด"}
        </Button>
      </PanelHead>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={refs.showEpic || refs.showCr ? "ค้นหา Key, Summary, Assignee, Epic หรือ CR" : "ค้นหา Key, Summary, Assignee"}
            aria-label="ค้นหาใน Traceability" className="pl-9" />
        </div>
        {epics.length > 0 && (
          <Select value={epic} onValueChange={setEpic}>
            <SelectTrigger className="w-64" aria-label="กรองตาม Epic"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทุก Epic</SelectItem>
              <SelectItem value={NO_EPIC}>ไม่ระบุ Epic</SelectItem>
              {epics.map((e) => (
                <SelectItem key={e.key} value={e.key} title={e.name ? `${e.key} ${e.name}` : e.key}>
                  {e.name ? shortName(e.name) : e.key} ({formatNumber(e.count)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <SelectTrigger className="w-60" aria-label="กรอง Traceability"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">แสดงทั้งหมด</SelectItem>
            <SelectItem value="br-empty">BR ที่ยังไม่มี User Story</SelectItem>
            <SelectItem value="story-orphan">User Story ที่ไม่ผูกกับ BR</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border bg-surface" role="region" aria-label="Traceability board">
        <div className="sticky top-0 z-[2] hidden grid-cols-[minmax(280px,360px)_minmax(0,1fr)] border-b bg-card md:grid" aria-hidden>
          <LaneTitle icon={<ClipboardList className="size-4" />} label="Business Requirement" count={shownBr} className="border-r" />
          <LaneTitle icon={<BookOpen className="size-4" />} label="User Story" count={shownStories} />
        </div>
        {rows.length ? rows.map((r) => (
          <TraceRow key={r.key} rowKey={r.key} br={r.br} stories={r.stories} collapsed={collapsed.has(r.key)} onToggle={() => toggle(r.key)} refs={refs} />
        )) : (
          <div className="px-6 py-10 text-center text-[13px] text-muted-foreground">ไม่พบรายการตามตัวกรอง</div>
        )}
      </div>
    </Panel>
  );
}

function LaneTitle({ icon, label, count, className }: { icon: React.ReactNode; label: string; count: number; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 px-3.5 py-2.5 text-[12.5px] font-semibold text-strong", className)}>
      <span className="text-muted-foreground">{icon}</span>{label}
      <strong className="rounded-full border px-2 font-mono text-[11.5px] font-medium tabular">{formatNumber(count)}</strong>
    </div>
  );
}

function TraceRow({ rowKey, br, stories, collapsed, onToggle, refs }: {
  rowKey: string; br: Issue | null; stories: Story[]; collapsed: boolean; onToggle: () => void; refs: Refs;
}) {
  const bodyId = `trace-body-${rowKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  const done = stories.filter((s) => isStrictDoneStatus(s.status)).length;
  const segments = useMemo(() => {
    const counts = new Map<string, number>();
    stories.forEach((s) => counts.set(s.status, (counts.get(s.status) || 0) + 1));
    return [...counts.entries()];
  }, [stories]);
  const Chevron = ChevronDown;
  return (
    <div className="grid grid-cols-1 border-t first:border-t-0 md:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
      <div className="min-w-0 border-b bg-card p-2.5 md:border-r md:border-b-0">
        {br ? <TraceCard item={br} refs={refs} /> : (
          <div className="flex items-center gap-2 rounded-md border border-dashed border-[color-mix(in_srgb,var(--red)_45%,var(--line))] px-3 py-2.5 text-[13px] font-semibold text-[var(--red-text)]">
            <Link2Off className="size-4" />ไม่ผูกกับ Business Requirement
          </div>
        )}
      </div>
      <div className="min-w-0 p-2.5">
        <button type="button" onClick={onToggle} aria-expanded={!collapsed} aria-controls={bodyId}
          className="mb-2 flex w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[12.5px] font-semibold text-muted-foreground hover:bg-hover hover:text-strong">
          <Chevron className={cn("size-4 transition-transform", collapsed && "-rotate-90")} />
          {br ? "User Story ที่เชื่อมโยง" : "User Story ที่ไม่ผูกกับ BR"}
          <span className="ml-auto font-mono tabular">{formatNumber(stories.length)}</span>
        </button>
        {collapsed ? (
          <div className="flex items-center gap-3 px-1.5 py-1 text-[12.5px] text-muted-foreground">
            {stories.length ? (
              <>
                <div className="flex h-2 max-w-[360px] min-w-20 flex-1 overflow-hidden rounded-full border bg-surface">
                  {segments.map(([status, n]) => (
                    <span key={status} className="block h-full" style={{ width: `${(n / stories.length) * 100}%`, background: statusColor(status) }} title={`${status}: ${n}`} />
                  ))}
                </div>
                <span className="tabular">Done {formatNumber(done)}/{formatNumber(stories.length)}</span>
              </>
            ) : "ยังไม่มี User Story"}
          </div>
        ) : (
          <div id={bodyId}>
            {stories.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2">
                {stories.map((s) => <TraceCard key={s.id} item={s} refs={refs} multi={s.valid.length > 1 ? s.valid.length : 0} />)}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-dashed border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] px-3 py-2.5 text-[13px] text-strong">
                <AlertTriangle className="size-4 text-[var(--amber)]" />ยังไม่มี User Story ผูกกับ Business Requirement นี้
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TraceCard({ item, refs, multi = 0 }: { item: Issue; refs: Refs; multi?: number }) {
  const tone = statusColor(item.status);
  const p = priorityInfo(item.priority);
  const showEpic = refs.showEpic && !!item.epicLink;
  const showCr = refs.showCr && item.changeRequests.length > 0;
  return (
    <div className="relative min-w-0 rounded-md border bg-card py-2 pr-2.5 pl-3.5 transition-colors hover:border-strong">
      <span className="absolute inset-y-0 left-0 w-[2px] rounded-l-md" style={{ background: tone }} aria-hidden />
      <div className="mb-1 flex items-center justify-between gap-2">
        <JiraKey id={item.displayId} className="text-[13px]" />
        {multi > 0 && (
          <span title={`User Story นี้เชื่อมกับ ${multi} Business Requirement`}
            className="rounded border border-[color-mix(in_srgb,var(--amber)_35%,transparent)] bg-[color-mix(in_srgb,var(--amber)_12%,transparent)] px-1.5 text-[11px] font-semibold whitespace-nowrap text-strong">
            {multi} BR
          </span>
        )}
      </div>
      <p className="mb-2 line-clamp-2 text-[12.5px] leading-normal text-foreground" title={item.summary}>{item.summary || "(ไม่มี Summary)"}</p>
      {(showEpic || showCr) && (
        <div className="mb-2 flex min-w-0 flex-wrap items-center gap-1">
          {showEpic && <EpicChip index={refs.index} epicKey={item.epicLink} className="max-w-[220px]" />}
          {showCr && <CrChips index={refs.index} keys={item.changeRequests} />}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex max-w-[55%] min-w-0 items-center gap-1.5 truncate rounded border px-2 py-0.5 text-[11.5px] text-strong">
          <i className="size-[7px] shrink-0 rounded-full" style={{ background: tone }} />
          <span className="truncate">{item.status}</span>
        </span>
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground" title={item.assignee || "ยังไม่ระบุผู้รับผิดชอบ"}>
            <span className={cn("grid size-[22px] shrink-0 place-items-center rounded-full text-[10px] font-bold",
              item.assignee ? "bg-strong text-[var(--bg-card)]" : "border border-dashed border-strong bg-surface text-subtle")}>
              {item.assignee ? initials(item.assignee) : "?"}
            </span>
            <span className="max-w-[110px] truncate">{item.assignee || "Unassigned"}</span>
          </span>
          <span className={cn("inline-flex", p.cls)} title={`Priority: ${p.label}`} aria-label={`Priority: ${p.label}`}><p.Icon className="size-[18px]" /></span>
        </div>
      </div>
    </div>
  );
}

function priorityInfo(priority: string) {
  const v = normalizeHeader(priority);
  const high = "text-[var(--red)]", med = "text-[var(--amber)]", low = "text-[var(--blue)]";
  if (!v) return { Icon: Minus, cls: "text-subtle", label: "ไม่ระบุ" };
  if (/highest|blocker|critical|urgent/.test(v)) return { Icon: ChevronsUp, cls: high, label: priority };
  if (/high|major/.test(v)) return { Icon: ChevronUp, cls: high, label: priority };
  if (/medium|normal/.test(v)) return { Icon: Equal, cls: med, label: priority };
  if (/lowest|trivial/.test(v)) return { Icon: ChevronsDown, cls: low, label: priority };
  if (/low|minor/.test(v)) return { Icon: ChevronDown, cls: low, label: priority };
  return { Icon: Minus, cls: "text-subtle", label: priority };
}

function initials(name: string) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
