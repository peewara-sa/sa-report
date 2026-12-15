// สร้าง JQL จากรายการที่ข้อมูลไม่ครบถ้วน (หรือรายการใน List ตามตัวกรอง) เพื่อเอาไปเปิดใน Jira แล้ว Bulk Edit
import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { qualityLabel, type IssueIndex, type PrioritySuggestion, type QualityCode } from "@/lib/analysis";
import type { Issue } from "@/lib/dataset";
import { formatNumber, shortName } from "@/lib/format";
import { statusGroupKey, STATUS_GROUPS, type StatusGroupKey } from "@/lib/status";
import { cn } from "@/lib/utils";
import { epicName } from "./IssueRefs";
import { JIRA_BROWSE_BASE_URL } from "./JiraKey";

type Item = Issue & { qualityIssues?: QualityCode[]; suggestedPriority?: PrioritySuggestion };
const CHUNK = 200; // key ต่อ 1 JQL · ยาวเกินนี้ Jira/URL มักตัด จึงแบ่งเป็นชุด
const ANY = "__any__";
const NONE = "__none__";
const jiraBase = JIRA_BROWSE_BASE_URL.replace(/\/browse\/?$/, "");
const quote = (v: string) => (/^[A-Za-z0-9_]+$/.test(v) ? v : `"${v.replace(/"/g, '\\"')}"`);

// mode "list": ใช้รายการที่ส่งมาตามตัวกรองในหน้า List เลย ไม่ต้องเลือกเงื่อนไขซ้ำ
export function JqlDialog({ open, onOpenChange, kind, items, rules = [], index, hasEpic, initialMissing = "all", mode = "quality" }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  kind: "story" | "br"; items: Item[]; rules?: readonly { code: QualityCode; label: string }[];
  index: IssueIndex; hasEpic: boolean; initialMissing?: QualityCode | "all"; mode?: "quality" | "list";
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)] sm:max-w-2xl">
        {open && <Body kind={kind} items={items} rules={rules} index={index} hasEpic={hasEpic} initialMissing={initialMissing} mode={mode} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ kind, items, rules, index, hasEpic, initialMissing, mode }: {
  kind: "story" | "br"; items: Item[]; rules: readonly { code: QualityCode; label: string }[];
  index: IssueIndex; hasEpic: boolean; initialMissing: QualityCode | "all"; mode: "quality" | "list";
}) {
  const listMode = mode === "list";
  const unit = kind === "story" ? "User Story" : "Business Requirement";
  const [missing, setMissing] = useState<QualityCode[]>(initialMissing === "all" ? [] : [initialMissing]);
  const [suggest, setSuggest] = useState(ANY);
  const [groups, setGroups] = useState<StatusGroupKey[]>([]);
  const [epic, setEpic] = useState(ANY);
  const [sprint, setSprint] = useState(ANY);
  const [copied, setCopied] = useState<number | null>(null);

  const hasSuggest = items.some((i) => i.suggestedPriority);
  const groupsUsed = STATUS_GROUPS.filter((g) => items.some((i) => statusGroupKey(i.status) === g.key));
  const epics = useMemo(() => [...new Set(items.map((i) => i.epicLink).filter(Boolean))]
    .map((k) => ({ k, name: epicName(index, k) })).sort((a, b) => (a.name || a.k).localeCompare(b.name || b.k, "th", { numeric: true })), [items, index]);
  const sprints = useMemo(() => [...new Set(items.map((i) => i.sprints.at(-1)).filter((s): s is string => !!s))]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true })), [items]);

  const picked = items.filter((i) =>
    (!missing.length || missing.some((m) => (i.qualityIssues || []).includes(m)))
    && (suggest === ANY || i.suggestedPriority?.level === suggest)
    && (!groups.length || groups.includes(statusGroupKey(i.status)))
    && (epic === ANY || (epic === NONE ? !i.epicLink : i.epicLink === epic))
    && (sprint === ANY || (sprint === NONE ? !i.sprints.length : i.sprints.at(-1) === sprint)))
    .sort((a, b) => a.displayId.localeCompare(b.displayId, "en", { numeric: true }));

  // Issue Type ใช้ชื่อจริงจากไฟล์ (เช่น Story) ถ้าหาไม่เจอใช้ค่าตั้งต้น
  const typeName = index.get(picked[0]?.id ?? items[0]?.id ?? "")?.type || (kind === "story" ? "Story" : "Business Requirement");
  const chunks: string[] = [];
  for (let i = 0; i < picked.length; i += CHUNK) {
    const keys = picked.slice(i, i + CHUNK).map((p) => p.displayId).join(", ");
    chunks.push(`issuetype = ${quote(typeName)} AND key in (${keys}) ORDER BY key ASC`);
  }

  async function copy(text: string, i: number) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    }
    setCopied(i); window.setTimeout(() => setCopied(null), 1600);
  }

  const toggle = <T,>(list: T[], v: T, set: (x: T[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const chip = (on: boolean) => cn("inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] transition",
    on ? "border-primary bg-brand-soft font-medium text-primary" : "text-muted-foreground hover:bg-hover hover:text-strong");

  return (
    <>
      <DialogHeader>
        <DialogTitle>สร้าง JQL สำหรับ {unit}</DialogTitle>
        <DialogDescription>{listMode
          ? `สร้างจากรายการที่แสดงใน List ตามคำค้นหาและตัวกรองตอนนี้ (${formatNumber(items.length)} รายการ) คัดลอก JQL ไปวางในช่อง Advanced search ของ Jira เพื่อเปิดรายการและ Bulk Edit ต่อได้เลย`
          : "เลือกเงื่อนไข แล้วคัดลอก JQL ไปวางในช่อง Advanced search ของ Jira เพื่อเปิดรายการและ Bulk Edit ต่อได้เลย"}</DialogDescription>
      </DialogHeader>

      <div className="-mx-5 flex min-h-0 flex-col gap-4 overflow-y-auto border-t px-5 pt-4">
        {!listMode && <>
        <Field label="ข้อมูลที่ขาด" hint="ไม่เลือก = ทุกประเภท · เลือกหลายอัน = ขาดอย่างใดอย่างหนึ่ง">
          {rules.map((r) => (
            <button key={r.code} type="button" className={chip(missing.includes(r.code))} onClick={() => toggle(missing, r.code, setMissing)} aria-pressed={missing.includes(r.code)}>
              {missing.includes(r.code) && <Check className="size-3.5" />}{qualityLabel(r.code)}
            </button>
          ))}
        </Field>
        <Field label="สถานะ" hint="ไม่เลือก = ทุกสถานะ">
          {groupsUsed.map((g) => (
            <button key={g.key} type="button" className={chip(groups.includes(g.key))} onClick={() => toggle(groups, g.key, setGroups)} aria-pressed={groups.includes(g.key)}>
              <i className="size-2 rounded-full" style={{ background: g.color }} />{g.label}
            </button>
          ))}
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          {hasSuggest && (
            <Pick label="Priority ที่แนะนำ" value={suggest} onChange={setSuggest}
              options={[{ v: ANY, l: "ทั้งหมด" }, ...["High", "Medium", "Low"].map((l) => ({ v: l, l: `แนะนำ ${l}` }))]} />
          )}
          {hasEpic && epics.length > 0 && (
            <Pick label="Epic" value={epic} onChange={setEpic}
              options={[{ v: ANY, l: "ทุก Epic" }, { v: NONE, l: "ไม่ระบุ Epic" }, ...epics.map((e) => ({ v: e.k, l: e.name ? shortName(e.name) : e.k }))]} />
          )}
          {sprints.length > 0 && (
            <Pick label="Sprint ปัจจุบัน" value={sprint} onChange={setSprint}
              options={[{ v: ANY, l: "ทุก Sprint" }, { v: NONE, l: "ไม่ระบุ Sprint" }, ...sprints.map((s) => ({ v: s, l: s }))]} />
          )}
        </div>
        </>}

        <section className="flex flex-col gap-2 pb-5">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-[13px] font-semibold text-strong">JQL · {formatNumber(picked.length)} รายการ</h4>
            {chunks.length > 1 && <span className="text-[12px] text-subtle">แบ่งเป็น {chunks.length} ชุด ชุดละไม่เกิน {CHUNK} รายการ</span>}
          </div>
          {chunks.length ? chunks.map((q, i) => (
            <div key={i} className="flex flex-col gap-1.5 rounded-lg border bg-surface p-2.5">
              {chunks.length > 1 && <span className="text-[11.5px] font-semibold text-muted-foreground">ชุดที่ {i + 1}</span>}
              <code className="max-h-28 overflow-y-auto font-mono text-[12px] leading-relaxed break-all text-strong select-all">{q}</code>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => copy(q, i)}>{copied === i ? <Check /> : <Copy />}{copied === i ? "คัดลอกแล้ว" : "คัดลอก JQL"}</Button>
                {q.length < 6000 && (
                  <Button size="sm" variant="outline" asChild>
                    <a href={`${jiraBase}/issues/?jql=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer"><ExternalLink />เปิดใน Jira</a>
                  </Button>
                )}
              </div>
            </div>
          )) : (
            <p className="rounded-lg border border-dashed px-3 py-4 text-center text-[13px] text-muted-foreground">ไม่มี {unit} ตามเงื่อนไขที่เลือก</p>
          )}
        </section>
      </div>
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12.5px] text-muted-foreground">{label}{hint && <span className="ml-2 text-[11.5px] text-subtle">{hint}</span>}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[12.5px] text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-72">{options.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}</SelectContent>
      </Select>
    </label>
  );
}
