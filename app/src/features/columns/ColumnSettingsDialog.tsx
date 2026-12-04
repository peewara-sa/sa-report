// ตั้งค่าคอลัมน์ — ยกมาจากแผง "ตั้งค่าคอลัมน์" เวอร์ชันเดิม + เพิ่ม Epic Name / Change Request / Changed Item(s)
import { useMemo, useState } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { changeLinkCandidates, headerLabels, type DetectedColumns } from "@/lib/columns";
import { countIssueTypes } from "@/lib/dataset";
import { formatNumber } from "@/lib/format";
import type { ColumnOverrides, ReportStore } from "@/lib/store";
import { cn } from "@/lib/utils";

type SingleKey = { [K in keyof DetectedColumns]: DetectedColumns[K] extends number ? K : never }[keyof DetectedColumns];
type MultiKey = "sprint" | "fixVersion" | "requirement" | "changeLink";

const SECTIONS: { title: string; sub?: string; fields: { key: SingleKey; label: string; required?: boolean }[] }[] = [
  {
    title: "คอลัมน์หลัก",
    sub: "จำเป็นต้องเลือก",
    fields: [
      { key: "type", label: "Issue Type", required: true },
      { key: "key", label: "Issue key", required: true },
      { key: "status", label: "Status", required: true },
    ],
  },
  {
    title: "รายละเอียด Issue",
    fields: [
      { key: "summary", label: "Summary" },
      { key: "created", label: "Created" },
      { key: "resolved", label: "Resolved" },
      { key: "assignee", label: "Assignee" },
      { key: "priority", label: "Priority" },
      { key: "acceptanceCriteria", label: "Acceptance Criteria" },
      { key: "storyPoints", label: "Story Points" },
      { key: "originalEstimate", label: "Original Estimate" },
      { key: "resolution", label: "Resolution" },
    ],
  },
  {
    title: "Epic และ Change Request",
    fields: [
      { key: "epicLink", label: "Epic Link" },
      { key: "epicName", label: "Epic Name (ชื่อ Epic)" },
      { key: "changedItems", label: "Changed Item(s)" },
    ],
  },
];

export function ColumnSettingsDialog({ store, open, onOpenChange, onToast }: {
  store: ReportStore; open: boolean; onOpenChange: (o: boolean) => void; onToast: (m: string) => void;
}) {
  const raw = store.rawDataset;
  if (!raw || !store.dataset) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl">
        {open && <Body store={store} onDone={() => onOpenChange(false)} onToast={onToast} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ store, onDone, onToast }: { store: ReportStore; onDone: () => void; onToast: (m: string) => void }) {
  const raw = store.rawDataset!;
  const auto = raw.detected;
  const [draft, setDraft] = useState<DetectedColumns>(() => ({ ...store.dataset!.detected }));
  const labels = useMemo(() => headerLabels(raw.headers), [raw.headers]);
  const set = <K extends keyof DetectedColumns>(k: K, v: DetectedColumns[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const multi: { key: MultiKey; label: string; candidates: number[]; empty: string; hint?: string }[] = [
    { key: "requirement", label: "Mapping กับ Business Requirement", candidates: auto.allRequirement, empty: "ไม่พบคอลัมน์ Requirement สำหรับตรวจสอบ Mapping", hint: "ต้องเลือกอย่างน้อย 1 คอลัมน์" },
    { key: "sprint", label: "Sprint", candidates: auto.sprint, empty: "ไม่พบคอลัมน์ Sprint / Sprint_13" },
    { key: "fixVersion", label: "Fix Version", candidates: auto.fixVersion, empty: "ไม่พบคอลัมน์ Fix Version" },
    { key: "changeLink", label: "Change Request (Issue link: Change)", candidates: changeLinkCandidates(raw.headers, auto.changeLink), empty: "ไม่พบคอลัมน์ Issue link (Change)" },
  ];

  const counts = useMemo(() => countIssueTypes({ ...raw, detected: { ...raw.detected, type: draft.type } }), [raw, draft.type]);
  const problems: string[] = [];
  SECTIONS[0].fields.forEach((f) => { if (draft[f.key] < 0) problems.push(`เลือกคอลัมน์ ${f.label}`); });
  if (!draft.requirement.length) problems.push("เลือกคอลัมน์ Mapping อย่างน้อย 1 คอลัมน์");
  if (draft.type >= 0 && !counts.story) problems.push("คอลัมน์ Issue Type ที่เลือกไม่มี User Story");
  if (draft.type >= 0 && !counts.br) problems.push("คอลัมน์ Issue Type ที่เลือกไม่มี Business Requirement");

  function apply() {
    // เก็บเฉพาะค่าที่ต่างจากที่ตรวจเจออัตโนมัติ
    const overrides: ColumnOverrides = {};
    (Object.keys(draft) as (keyof DetectedColumns)[]).forEach((k) => {
      const a = draft[k], b = auto[k];
      const same = Array.isArray(a) && Array.isArray(b) ? a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]) : a === b;
      if (!same) (overrides as Record<string, unknown>)[k] = a;
    });
    store.setOverrides(overrides);
    onToast(Object.keys(overrides).length ? "ใช้การตั้งค่าคอลัมน์ใหม่แล้ว" : "ใช้คอลัมน์ที่ตรวจเจออัตโนมัติ");
    onDone();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>ตั้งค่าคอลัมน์</DialogTitle>
        <DialogDescription>
          ระบบเลือกคอลัมน์ให้อัตโนมัติจากหัวตาราง Jira · เปลี่ยนได้ถ้าไฟล์ใช้ชื่อคอลัมน์ต่างไป
          <span className="mt-1 block text-[12px] text-subtle">
            {raw.fileName} · {formatNumber(raw.rows.length)} แถว · {formatNumber(raw.headers.length)} คอลัมน์
            {draft.type >= 0 && ` · User Story ${formatNumber(counts.story)} · Business Requirement ${formatNumber(counts.br)}`}
          </span>
        </DialogDescription>
      </DialogHeader>

      <div className="-mx-5 flex min-h-0 flex-col gap-5 overflow-y-auto border-y px-5 py-4">
        {SECTIONS.map((sec) => (
          <section key={sec.title} className="flex flex-col gap-2.5">
            <h4 className="text-[13px] font-semibold text-strong">{sec.title}{sec.sub && <span className="ml-2 font-normal text-subtle">{sec.sub}</span>}</h4>
            <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
              {sec.fields.map((f) => (
                <label key={f.key} className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                    {f.label}{f.required && <span className="text-[var(--red)]">*</span>}
                    {draft[f.key] !== auto[f.key] && <span className="rounded bg-brand-soft px-1 text-[10.5px] font-semibold text-primary">แก้แล้ว</span>}
                  </span>
                  <Select value={String(draft[f.key])} onValueChange={(v) => set(f.key, Number(v))}>
                    <SelectTrigger className={cn("w-full", f.required && draft[f.key] < 0 && "border-[var(--red)]")} aria-label={f.label}><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-80">
                      <SelectItem value="-1" className="text-subtle">{f.required ? "กรุณาเลือกคอลัมน์" : "ไม่ใช้คอลัมน์นี้"}</SelectItem>
                      {labels.map((l, i) => <SelectItem key={i} value={String(i)}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </label>
              ))}
            </div>
          </section>
        ))}

        <section className="flex flex-col gap-3">
          <h4 className="text-[13px] font-semibold text-strong">คอลัมน์ที่เลือกได้หลายคอลัมน์</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {multi.map((m) => (
              <fieldset key={m.key} className="flex min-w-0 flex-col gap-1.5 rounded-lg border p-3">
                <legend className="px-1 text-[12.5px] text-muted-foreground">{m.label}</legend>
                {m.hint && <span className="-mt-1 text-[11.5px] text-subtle">{m.hint}</span>}
                {m.candidates.length ? (
                  <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
                    {m.candidates.map((i) => (
                      <label key={i} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13px] hover:bg-hover">
                        <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={draft[m.key].includes(i)}
                          onChange={(e) => set(m.key, e.target.checked ? [...draft[m.key], i].sort((x, y) => x - y) : draft[m.key].filter((x) => x !== i))} />
                        <span className="truncate" title={labels[i]}>{labels[i]}</span>
                      </label>
                    ))}
                  </div>
                ) : <span className="text-[12.5px] text-subtle">{m.empty}</span>}
              </fieldset>
            ))}
          </div>
        </section>
      </div>

      <DialogFooter>
        {problems.length > 0 && (
          <p className="mr-auto flex items-start gap-1.5 text-[12.5px] text-[var(--red-text)]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />{problems.join(" · ")}
          </p>
        )}
        <Button variant="ghost" className={problems.length ? "" : "mr-auto"} onClick={() => setDraft({ ...auto })}><RotateCcw />คืนค่าอัตโนมัติ</Button>
        <Button variant="outline" onClick={onDone}>ยกเลิก</Button>
        <Button onClick={apply} disabled={problems.length > 0}>ใช้การตั้งค่านี้</Button>
      </DialogFooter>
    </>
  );
}
