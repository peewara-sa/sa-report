import { createContext, useContext } from "react";
import type { Dataset } from "./dataset";
import { statusSortValue } from "./sort";

// ค่ามาตรฐานที่ให้เลือกได้เสมอ แม้ไฟล์ที่อัปโหลดจะไม่มีรายการเป็นค่านั้น
export const STANDARD_STATUSES = ["Open", "In Progress", "Resolved", "Reopen", "Done"];
export const STANDARD_RESOLUTIONS = ["Done", "Won't Do", "Duplicate", "Cannot Reproduce"];

export interface FilterUniverse { statuses: string[]; resolutions: string[] }

// รวมค่าที่ไม่ซ้ำ (ไม่สนตัวพิมพ์เล็ก/ใหญ่ · ใช้ตัวสะกดจากไฟล์ก่อน)
function uniq(values: string[]): string[] {
  const seen = new Map<string, string>();
  values.map((v) => v.trim()).filter(Boolean).forEach((v) => { const k = v.toLowerCase(); if (!seen.has(k)) seen.set(k, v); });
  return [...seen.values()];
}

// ตัวเลือก Status / Resolution = ค่าจากทั้งไฟล์ (ทุกโปรเจค ทุก Issue Type) + ค่ามาตรฐาน
export function buildUniverse(ds: Dataset | null | undefined): FilterUniverse {
  const col = (i: number) => (ds && i >= 0 ? ds.rows.map((r) => String(r[i] ?? "")) : []);
  return {
    statuses: uniq([...col(ds?.detected.status ?? -1), ...STANDARD_STATUSES])
      .sort((a, b) => (statusSortValue(a) ?? "").localeCompare(statusSortValue(b) ?? "") || a.localeCompare(b)),
    resolutions: uniq([...col(ds?.detected.resolution ?? -1), ...STANDARD_RESOLUTIONS]),
  };
}

export const FilterUniverseContext = createContext<FilterUniverse>(buildUniverse(null));
export const useFilterUniverse = () => useContext(FilterUniverseContext);

// เติมค่าที่ยังไม่มีในตัวเลือก (จำนวน 0) · เทียบแบบไม่สนตัวพิมพ์
export function completeOptions<O extends { value: string; label: string; count: number }>(
  options: O[], universe: string[], make: (value: string) => O,
): O[] {
  const have = new Set(options.map((o) => o.value.toLowerCase()));
  return [...options, ...universe.filter((v) => !have.has(v.toLowerCase())).map(make)];
}
