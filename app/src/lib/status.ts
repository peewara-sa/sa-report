import { normalizeHeader } from "./columns";

const DONE_STATUSES = new Set(["done", "closed", "complete", "completed", "resolved", "accepted", "เสร็จ", "เสร็จสิ้น", "ปิดงาน"]);

export const isDoneStatus = (status: string) => DONE_STATUSES.has(normalizeHeader(status));
export const isStrictDoneStatus = (status: string) => normalizeHeader(status) === "done";

export const STATUS_GROUPS = [
  { key: "done", label: "Done", color: "var(--c-status-done)" },
  { key: "progress", label: "In Progress", color: "var(--c-status-progress)" },
  { key: "todo", label: "To Do", color: "var(--c-status-todo)" },
  { key: "blocked", label: "Blocked / Reopen", color: "var(--c-status-blocked)" },
  { key: "other", label: "อื่น ๆ", color: "var(--c-status-other)" },
] as const;

export type StatusGroupKey = (typeof STATUS_GROUPS)[number]["key"];

export function statusGroupKey(status: string): StatusGroupKey {
  const value = normalizeHeader(status);
  if (isDoneStatus(value)) return "done";
  if (/progress|doing|develop|review|test/.test(value)) return "progress";
  if (/block|reject|cancel|fail|reopen/.test(value)) return "blocked";
  if (/open|to do|todo|backlog|parking/.test(value)) return "todo";
  return "other";
}

export const statusColor = (status: string) => STATUS_GROUPS.find((g) => g.key === statusGroupKey(status))!.color;
