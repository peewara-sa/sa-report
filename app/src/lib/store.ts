import { useCallback, useEffect, useMemo, useState } from "react";
import { buildDataset, classifyRows, listProjects, type Dataset } from "./dataset";
import type { DetectedColumns } from "./columns";
import { analyze } from "./analysis";
import { readStorage } from "./safeStorage";

const CSV_KEY = "saReport.react.csv"; // เก็บไฟล์ล่าสุดไว้ใน sessionStorage (refresh แล้วไม่หาย ปิดแท็บแล้วหาย เหมือนเดิม)
const PROJECT_KEY = "saReport.react.project";
const COLUMNS_KEY = "saReport.react.columns"; // คอลัมน์ที่ผู้ใช้เลือกเอง (ทับค่าที่ตรวจเจออัตโนมัติ) ผูกกับไฟล์ปัจจุบัน

export type ColumnOverrides = Partial<DetectedColumns>;

export function useReportStore() {
  const [rawDataset, setDataset] = useState<Dataset | null>(() => {
    try {
      const saved = JSON.parse(readStorage("session", CSV_KEY) || "null");
      return saved ? buildDataset(saved.text, saved.fileName, saved.fileSize, saved.loadedAt) : null;
    } catch { return null; }
  });
  const [overrides, setOverridesState] = useState<ColumnOverrides>(() => {
    try {
      const saved = JSON.parse(readStorage("session", COLUMNS_KEY) || "null");
      return saved && rawDataset && saved.loadedAt === rawDataset.loadedAt ? saved.columns : {};
    } catch { return {}; }
  });
  // dataset ที่ทุกแท็บใช้ = ค่าที่ตรวจเจอ + ค่าที่ผู้ใช้ตั้งเอง
  const dataset = useMemo<Dataset | null>(
    () => (rawDataset ? { ...rawDataset, detected: { ...rawDataset.detected, ...overrides } } : null),
    [rawDataset, overrides],
  );
  const setOverrides = useCallback((columns: ColumnOverrides) => {
    setOverridesState(columns);
    try {
      if (rawDataset && Object.keys(columns).length) sessionStorage.setItem(COLUMNS_KEY, JSON.stringify({ loadedAt: rawDataset.loadedAt, columns }));
      else sessionStorage.removeItem(COLUMNS_KEY);
    } catch { /* ignore */ }
  }, [rawDataset]);
  const projects = useMemo(() => (dataset ? listProjects(dataset) : []), [dataset]);
  const [projectFilter, setProjectFilterState] = useState<string>(() => readStorage("session", PROJECT_KEY) || "all");

  useEffect(() => {
    if (projectFilter !== "all" && dataset && !projects.some((p) => p.id === projectFilter)) setProjectFilterState("all");
  }, [projects, projectFilter, dataset]);

  const setProjectFilter = useCallback((id: string) => {
    setProjectFilterState(id);
    try { sessionStorage.setItem(PROJECT_KEY, id); } catch { /* ignore */ }
  }, []);

  const loadText = useCallback((text: string, fileName: string, fileSize: number) => {
    const ds = buildDataset(text, fileName, fileSize); // throw ถ้าไฟล์ผิดรูปแบบ
    setDataset(ds);
    setOverridesState({});
    setProjectFilterState("all");
    try {
      sessionStorage.setItem(CSV_KEY, JSON.stringify({ text, fileName, fileSize, loadedAt: ds.loadedAt }));
      sessionStorage.removeItem(PROJECT_KEY);
      sessionStorage.removeItem(COLUMNS_KEY);
    } catch { /* ไฟล์ใหญ่เกิน sessionStorage: ใช้ได้แต่ refresh แล้วต้องโหลดใหม่ */ }
    return ds;
  }, []);

  const reset = useCallback(() => {
    setDataset(null);
    setOverridesState({});
    setProjectFilterState("all");
    try { sessionStorage.removeItem(CSV_KEY); sessionStorage.removeItem(PROJECT_KEY); sessionStorage.removeItem(COLUMNS_KEY); } catch { /* ignore */ }
  }, []);

  const stories = useMemo(() => (dataset ? classifyRows(dataset, "story", projectFilter) : []), [dataset, projectFilter]);
  const analysis = useMemo(() => (dataset ? analyze(dataset, projectFilter) : null), [dataset, projectFilter]);
  const isMultiProjectView = projectFilter === "all" && projects.length > 1;

  return { dataset, rawDataset, overrides, setOverrides, projects, projectFilter, setProjectFilter, loadText, reset, stories, analysis, isMultiProjectView };
}

export type ReportStore = ReturnType<typeof useReportStore>;
