// แสดง Epic และ Change Request ที่ผูกกับ Issue — ใช้ร่วมกันในตาราง/การ์ดหลายหน้า
import type { IssueIndex } from "@/lib/analysis";
import { shortName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FileDiff } from "lucide-react";
import { JIRA_BROWSE_BASE_URL } from "./JiraKey";

// ชื่อ Epic: ใช้ Epic Name จากแถว Epic ในไฟล์ ถ้าไม่มีใช้ Summary ถ้าไม่มีแถว Epic ใช้ Key
export function epicName(index: IssueIndex, key: string) {
  const ref = index.get(key.trim().toLocaleUpperCase("en-US"));
  return ref?.epicName || ref?.summary || "";
}
export const epicText = (index: IssueIndex, key: string) => {
  if (!key) return "";
  const name = epicName(index, key);
  return name ? `${key} ${name}` : key;
};
export const crText = (index: IssueIndex, keys: string[]) =>
  keys.map((k) => { const s = index.get(k)?.summary; return s ? `${k} ${s}` : k; }).join("; ");

const href = (id: string) => `${JIRA_BROWSE_BASE_URL}${encodeURIComponent(id)}`;

export function EpicChip({ index, epicKey, className }: { index: IssueIndex; epicKey: string; className?: string }) {
  if (!epicKey) return <span className="text-subtle">—</span>;
  const name = epicName(index, epicKey);
  return (
    <a href={href(epicKey)} target="_blank" rel="noopener noreferrer" title={name ? `Epic ${epicKey}: ${name}` : `Epic ${epicKey}`}
      className={cn("inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border bg-surface px-1.5 py-0.5 text-[12px] text-strong hover:border-strong", className)}>
      <span className="size-1.5 shrink-0 rounded-full bg-[var(--c-cat-7)]" aria-hidden />
      <span className="truncate">{name ? shortName(name) : epicKey}</span>
    </a>
  );
}

export function CrChips({ index, keys, className, compact }: { index: IssueIndex; keys: string[]; className?: string; compact?: boolean }) {
  if (!keys.length) return <span className="text-subtle">—</span>;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {keys.map((k) => {
        const ref = index.get(k);
        return (
          <a key={k} href={href(ref?.displayId || k)} target="_blank" rel="noopener noreferrer"
            title={ref?.summary ? `Change Request ${k}: ${ref.summary}${ref.status ? ` (${ref.status})` : ""}` : `Change Request ${k}`}
            className="inline-flex items-center gap-1 rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[11.5px] font-semibold whitespace-nowrap text-primary hover:underline">
            {!compact && <FileDiff className="size-3 shrink-0 opacity-70" aria-hidden />}{k}
          </a>
        );
      })}
    </span>
  );
}
