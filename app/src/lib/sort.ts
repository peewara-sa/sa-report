// เรียงข้อมูลในตาราง: คลิกหัวคอลัมน์ = น้อย→มาก · คลิกซ้ำ = มาก→น้อย · คลิกครั้งที่ 3 = กลับเป็นลำดับเดิม
import { useMemo, useState } from "react";
import { normalizeHeader } from "./columns";
import { isMissingValue } from "./dataset";
import { statusGroupKey } from "./status";

export type SortValue = string | number | null | undefined;
export type SortDir = "asc" | "desc";
export type SortSpec<T> = Record<string, { value: (r: T) => SortValue; kind?: "text" | "key" | "number" }>;

const collatorKey = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const collatorText = new Intl.Collator("th", { numeric: true, sensitivity: "base" });

// ลำดับตาม workflow: To Do → In Progress → Blocked/Reopen → อื่น ๆ → Done
const STATUS_ORDER = { todo: 0, progress: 1, blocked: 2, other: 3, done: 4 } as const;
export const statusRank = (status: string) => (isMissingValue(status) ? null : STATUS_ORDER[statusGroupKey(status)] * 1000);
export const statusSortValue = (status: string) => {
  const r = statusRank(status);
  return r === null ? null : `${String(r).padStart(4, "0")} ${status}`;
};

// Priority: Highest/Blocker = 4 … Lowest = 0 · ไม่ระบุ = null (ไว้ท้ายเสมอ)
export function priorityRank(value: string): number | null {
  const v = normalizeHeader(value);
  if (!v || isMissingValue(v)) return null;
  if (/highest|blocker|critical|urgent/.test(v)) return 4;
  if (/high|major/.test(v)) return 3;
  if (/medium|normal/.test(v)) return 2;
  if (/lowest|trivial/.test(v)) return 0;
  if (/low|minor/.test(v)) return 1;
  return null;
}

export function useSort<T>(rows: T[], spec: SortSpec<T>) {
  const [state, setState] = useState<{ key: string; dir: SortDir } | null>(null);
  const sorted = useMemo(() => {
    if (!state || !spec[state.key]) return rows;
    const { value, kind = "text" } = spec[state.key];
    const sign = state.dir === "asc" ? 1 : -1;
    const empty = (v: SortValue) => v === null || v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v));
    return rows
      .map((r, i) => ({ r, i, v: value(r) }))
      .sort((a, b) => {
        const ea = empty(a.v), eb = empty(b.v);
        if (ea || eb) return ea && eb ? a.i - b.i : ea ? 1 : -1; // ค่าว่างไว้ท้ายเสมอ
        let c: number;
        if (typeof a.v === "number" && typeof b.v === "number") c = a.v - b.v;
        else c = (kind === "key" ? collatorKey : collatorText).compare(String(a.v), String(b.v));
        return c * sign || a.i - b.i;
      })
      .map((x) => x.r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, state]);
  const toggle = (key: string) => setState((s) => (!s || s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));
  return { sorted, sortKey: state?.key ?? null, dir: state?.dir ?? null, toggle };
}
export type SortState = Pick<ReturnType<typeof useSort>, "sortKey" | "dir" | "toggle">;
