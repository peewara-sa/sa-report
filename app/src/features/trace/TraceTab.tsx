// Traceability Board — ยกมาจาก renderTraceability() เวอร์ชันเดิม + เพิ่ม Epic / Change Request บนการ์ด และตัวกรอง Epic
import { useMemo, useState } from "react";
import {
  AlertTriangle, BookOpen, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, ChevronsDownUp, ChevronsUpDown,
  ClipboardList, Equal, Eye, EyeOff, FileDiff, Layers, Link2Off, Minus, Search,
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

interface Refs { index: IssueIndex; showEpic: boolean; showCr: boolean; laneEpic: boolean; laneBr: boolean; laneCr: boolean }
type LaneKey = "epic" | "br" | "cr";
const LANES_KEY = "saReport.traceLanes";
interface Row { key: string; br: Issue | null; stories: Story[]; epic: string; crs: string[] }
interface Group { key: string; epic: string | null; rows: Row[] }

export function TraceTab({ a }: { a: Analysis }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [epic, setEpic] = useState<string>("all");
  // บอร์ดใหญ่ (> 300 Story) ย่อทุกแถวไว้ก่อน เหมือนเดิม
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(a.stories.length > 300 ? a.brs.map((b) => b.id) : []));
  // เลนที่เปิดอยู่ (จำไว้ใน localStorage) · เลน User Story เปิดเสมอ
  const [shown, setShown] = useState<Record<LaneKey, boolean>>(() => {
    try { return { epic: true, br: true, cr: true, ...JSON.parse(localStorage.getItem(LANES_KEY) || "{}") }; }
    catch { return { epic: true, br: true, cr: true }; }
  });
  const toggleLane = (k: LaneKey) => setShown((prev) => {
    const next = { ...prev, [k]: !prev[k] };
    try { localStorage.setItem(LANES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const refs: Refs = {
    index: a.issueIndex, showEpic: a.hasEpic, showCr: a.hasCr,
    laneEpic: a.hasEpic && shown.epic, laneBr: shown.br, laneCr: a.hasCr && shown.cr,
  };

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

  const rows: Row[] = [];
  const crsOf = (items: Issue[]) => [...new Set(items.flatMap((i) => i.changeRequests))].sort((x, y) => x.localeCompare(y, "en", { numeric: true }));
  if (filter !== "story-orphan") {
    [...a.brs].sort(byKey).forEach((br) => {
      const linked = storiesByBr.get(br.id) || [];
      if (filter === "br-empty" && linked.length) return;
      let visible = linked;
      if (filtering && !matches(br)) {
        visible = linked.filter(matches);
        if (!visible.length) return;
      }
      rows.push({ key: br.id, br, stories: visible, epic: br.epicLink, crs: crsOf([br, ...visible]) });
    });
  }
  if (filter !== "br-empty") {
    let orphans = a.storyUnlinked.slice().sort(byKey);
    if (filtering) orphans = orphans.filter(matches);
    if (orphans.length) rows.push({ key: ORPHAN_KEY, br: null, stories: orphans, epic: "", crs: crsOf(orphans) });
  }
  // จัดกลุ่ม BR ตาม Epic (lane ซ้ายสุด) · ไม่ระบุ Epic ไว้ท้าย · Story ที่ไม่ผูก Business Requirement เป็นกลุ่มสุดท้าย
  const groups: Group[] = [];
  if (refs.laneEpic) {
    const map = new Map<string, Row[]>();
    rows.filter((r) => r.br).forEach((r) => { if (!map.has(r.epic)) map.set(r.epic, []); map.get(r.epic)!.push(r); });
    const label = (k: string) => (epicName(a.issueIndex, k) || k).toLocaleLowerCase("th");
    [...map.keys()].sort((x, y) => (!x ? 1 : !y ? -1 : label(x).localeCompare(label(y), "th", { numeric: true })))
      .forEach((k) => groups.push({ key: k || NO_EPIC, epic: k, rows: map.get(k)! }));
    const orphan = rows.find((r) => !r.br);
    if (orphan) groups.push({ key: ORPHAN_KEY, epic: null, rows: [orphan] });
  } else {
    groups.push({ key: "all", epic: null, rows });
  }
  const crCount = new Set(rows.flatMap((r) => r.crs)).size;
  const epicCount = groups.filter((g) => g.epic).length;
  // ความกว้าง lane: Epic | BR | User Story | CR (ซ่อน lane ที่ไฟล์ไม่มีข้อมูล)
  const inner = `${refs.laneBr ? "minmax(240px,300px) " : ""}minmax(0,1fr)${refs.laneCr ? " minmax(180px,230px)" : ""}`;
  const laneCols = { "--outer": refs.laneEpic ? "minmax(170px,200px) minmax(0,1fr)" : "minmax(0,1fr)", "--inner": inner,
    "--head": `${refs.laneEpic ? "minmax(170px,200px) " : ""}${inner}` } as React.CSSProperties;
  const laneOptions = ([
    { k: "epic", label: "Epic", available: a.hasEpic },
    { k: "br", label: "Business Requirement", available: true },
    { k: "cr", label: "Change Request", available: a.hasCr },
  ] as const).filter((l) => l.available);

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
        sub={`Business Requirement ${formatNumber(a.brs.length)} รายการ · User Story ${formatNumber(a.stories.length)} รายการ · Business Requirement ที่ยังไม่มี Story ${formatNumber(a.brUnlinked.length)} · Story ที่ไม่ผูก Business Requirement ${formatNumber(a.storyUnlinked.length)}`}
      >
        <Button variant="outline" size="sm" onClick={() => setAll(!allCollapsed)} disabled={!rows.length}>
          {allCollapsed ? <ChevronsUpDown /> : <ChevronsDownUp />}{allCollapsed ? "ขยายทั้งหมด" : "ย่อทั้งหมด"}
        </Button>
      </PanelHead>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={refs.showEpic || refs.showCr ? "ค้นหา Key, Summary, Assignee, Epic หรือ Change Request" : "ค้นหา Key, Summary, Assignee"}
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
            <SelectItem value="br-empty">Business Requirement ที่ยังไม่มี User Story</SelectItem>
            <SelectItem value="story-orphan">User Story ที่ไม่ผูกกับ Business Requirement</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted-foreground" role="group" aria-label="เลือกเลนที่จะแสดง">
        <span className="mr-1">แสดงเลน</span>
        {laneOptions.map((l) => (
          <button key={l.k} type="button" onClick={() => toggleLane(l.k)} aria-pressed={shown[l.k]}
            className={cn("inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 transition",
              shown[l.k] ? "border-primary bg-brand-soft font-medium text-primary" : "text-muted-foreground hover:bg-hover hover:text-strong")}>
            {shown[l.k] ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}{l.label}
          </button>
        ))}
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-dashed px-2.5 text-subtle" title="เลน User Story แสดงเสมอ">
          <Eye className="size-3.5" />User Story
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-surface" role="region" aria-label="Traceability board" style={laneCols}>
        <div className="hidden grid-cols-(--head) md:min-w-[900px] border-b bg-card md:grid" aria-hidden>
          {refs.laneEpic && <LaneTitle icon={<Layers className="size-4" />} label="Epic" count={epicCount} className="border-r" />}
          {refs.laneBr && <LaneTitle icon={<ClipboardList className="size-4" />} label="Business Requirement" count={shownBr} className="border-r" />}
          <LaneTitle icon={<BookOpen className="size-4" />} label="User Story" count={shownStories} className={refs.laneCr ? "border-r" : ""} />
          {refs.laneCr && <LaneTitle icon={<FileDiff className="size-4" />} label="Change Request" count={crCount} />}
        </div>
        {rows.length ? groups.map((g) => (
          <div key={g.key} className="grid grid-cols-1 border-t md:min-w-[900px] first:border-t-0 md:grid-cols-(--outer)">
            {refs.laneEpic && (
              <div className="min-w-0 border-b bg-card p-2.5 md:border-r md:border-b-0">
                <div>
                  {g.epic === null ? <span className="block px-1 py-2 text-[12.5px] text-subtle">—</span>
                    : <EpicCard epicKey={g.epic} rows={g.rows} index={refs.index} />}
                </div>
              </div>
            )}
            <div className="min-w-0">
              {g.rows.map((r) => (
                <TraceRow key={r.key} row={r} collapsed={collapsed.has(r.key)} onToggle={() => toggle(r.key)} refs={refs} />
              ))}
            </div>
          </div>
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

function TraceRow({ row, collapsed, onToggle, refs }: { row: Row; collapsed: boolean; onToggle: () => void; refs: Refs }) {
  const { key: rowKey, br, stories } = row;
  const bodyId = `trace-body-${rowKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  const done = stories.filter((s) => isStrictDoneStatus(s.status)).length;
  const segments = useMemo(() => {
    const counts = new Map<string, number>();
    stories.forEach((s) => counts.set(s.status, (counts.get(s.status) || 0) + 1));
    return [...counts.entries()];
  }, [stories]);
  const Chevron = ChevronDown;
  return (
    <div className="grid grid-cols-1 border-t first:border-t-0 md:grid-cols-(--inner)">
      {refs.laneBr && <div className="min-w-0 border-b bg-card p-2.5 md:border-r md:border-b-0">
        {br ? <TraceCard item={br} refs={refs} hideEpic={refs.laneEpic} /> : (
          <div className="flex items-center gap-2 rounded-md border border-dashed border-[color-mix(in_srgb,var(--red)_45%,var(--line))] px-3 py-2.5 text-[13px] font-semibold text-[var(--red-text)]">
            <Link2Off className="size-4" />ไม่ผูกกับ Business Requirement
          </div>
        )}
      </div>}
      <div className="min-w-0 p-2.5">
        <button type="button" onClick={onToggle} aria-expanded={!collapsed} aria-controls={bodyId}
          className="mb-2 flex w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[12.5px] font-semibold text-muted-foreground hover:bg-hover hover:text-strong">
          <Chevron className={cn("size-4 transition-transform", collapsed && "-rotate-90")} />
          {br ? "User Story ที่เชื่อมโยง" : "User Story ที่ไม่ผูกกับ Business Requirement"}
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
                {stories.map((s) => (
                  <TraceCard key={s.id} item={s} refs={refs} multi={s.valid.length > 1 ? s.valid.length : 0}
                    hideEpic={refs.laneEpic && (!br || s.epicLink === row.epic)} />
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-dashed border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] px-3 py-2.5 text-[13px] text-strong">
                <AlertTriangle className="size-4 text-[var(--amber)]" />ยังไม่มี User Story ผูกกับ Business Requirement นี้
              </div>
            )}
          </div>
        )}
      </div>
      {refs.laneCr && (
        <div className="min-w-0 border-t p-2.5 md:border-t-0 md:border-l">
          {row.crs.length ? (
            <div className="flex flex-col gap-2">
              {row.crs.map((k) => <CrCard key={k} crKey={k} index={refs.index} stories={stories.filter((s) => s.changeRequests.includes(k)).length} onBr={!!br?.changeRequests.includes(k)} />)}
            </div>
          ) : <span className="block px-1 py-1 text-[12.5px] text-subtle">—</span>}
        </div>
      )}
    </div>
  );
}

function EpicCard({ epicKey, rows, index }: { epicKey: string; rows: Row[]; index: IssueIndex }) {
  if (!epicKey) {
    return (
      <div className="rounded-md border border-dashed px-3 py-2.5 text-[12.5px] text-muted-foreground">
        ไม่ระบุ Epic<span className="mt-0.5 block text-[11.5px] text-subtle">Business Requirement {formatNumber(rows.length)} รายการ</span>
      </div>
    );
  }
  const ref = index.get(epicKey.toLocaleUpperCase("en-US"));
  const name = epicName(index, epicKey);
  const stories = [...new Map(rows.flatMap((r) => r.stories).map((s) => [s.id, s])).values()];
  const done = stories.filter((s) => isStrictDoneStatus(s.status)).length;
  const pct = stories.length ? (done / stories.length) * 100 : 0;
  return (
    <div className="relative min-w-0 rounded-md border bg-card py-2 pr-2.5 pl-3.5">
      <span className="absolute inset-y-0 left-0 w-[3px] rounded-l-md bg-[var(--c-cat-7)]" aria-hidden />
      <JiraKey id={ref?.displayId || epicKey} className="text-[12.5px]" />
      <p className="mt-0.5 mb-2 line-clamp-3 text-[13px] leading-snug font-semibold text-strong" title={name || epicKey}>{name ? shortName(name) : "(ไม่พบแถว Epic ในไฟล์)"}</p>
      {ref?.status && (
        <span className="mb-2 inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11.5px] text-strong">
          <i className="size-[7px] rounded-full" style={{ background: statusColor(ref.status) }} />{ref.status}
        </span>
      )}
      <div className="flex flex-col gap-1 text-[11.5px] text-muted-foreground">
        <span className="tabular">Business Requirement {formatNumber(rows.length)} · Story {formatNumber(stories.length)}</span>
        {stories.length > 0 && (
          <>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full bg-done" style={{ width: `${pct}%` }} /></div>
            <span className="tabular">Done {formatNumber(done)}/{formatNumber(stories.length)}</span>
          </>
        )}
      </div>
    </div>
  );
}

function CrCard({ crKey, index, stories, onBr }: { crKey: string; index: IssueIndex; stories: number; onBr: boolean }) {
  const ref = index.get(crKey);
  const tone = ref?.status ? statusColor(ref.status) : "var(--subtle)";
  const where = [onBr ? "Business Requirement นี้" : "", stories ? `${formatNumber(stories)} Story` : ""].filter(Boolean).join(" · ");
  return (
    <div className="relative min-w-0 rounded-md border bg-card py-2 pr-2.5 pl-3.5">
      <span className="absolute inset-y-0 left-0 w-[2px] rounded-l-md" style={{ background: tone }} aria-hidden />
      <div className="flex items-center gap-1.5">
        <FileDiff className="size-3.5 shrink-0 text-primary" aria-hidden />
        <JiraKey id={ref?.displayId || crKey} className="text-[12.5px]" />
      </div>
      <p className="mt-1 line-clamp-2 text-[12px] leading-normal" title={ref?.summary}>{ref?.summary || <span className="text-subtle">ไม่พบแถว Change Request ในไฟล์</span>}</p>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11.5px] text-muted-foreground">
        {ref?.status && <span className="inline-flex items-center gap-1.5"><i className="size-[7px] rounded-full" style={{ background: tone }} />{ref.status}</span>}
        {where && <span>กระทบ {where}</span>}
      </div>
    </div>
  );
}

function TraceCard({ item, refs, multi = 0, hideEpic = false }: { item: Issue; refs: Refs; multi?: number; hideEpic?: boolean }) {
  const tone = statusColor(item.status);
  const p = priorityInfo(item.priority);
  const showEpic = refs.showEpic && !!item.epicLink && !hideEpic;
  const showCr = refs.showCr && item.changeRequests.length > 0;
  return (
    <div className="relative min-w-0 rounded-md border bg-card py-2 pr-2.5 pl-3.5 transition-colors hover:border-strong">
      <span className="absolute inset-y-0 left-0 w-[2px] rounded-l-md" style={{ background: tone }} aria-hidden />
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <JiraKey id={item.displayId} className="text-[13px]" />
        {multi > 0 && (
          <span title={`User Story นี้เชื่อมกับ ${multi} Business Requirement`}
            className="rounded border border-[color-mix(in_srgb,var(--amber)_35%,transparent)] bg-[color-mix(in_srgb,var(--amber)_12%,transparent)] px-1.5 text-[11px] font-semibold whitespace-nowrap text-strong">
            {multi} Business Requirement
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
