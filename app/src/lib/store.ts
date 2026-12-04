import { useCallback, useEffect, useMemo, useState } from "react";
import { buildDataset, classifyRows, listProjects, type Dataset } from "./dataset";
import { analyze } from "./analysis";
import { readStorage } from "./safeStorage";

const CSV_KEY = "saReport.react.csv"; // เก็บไฟล์ล่าสุดไว้ใน sessionStorage (refresh แล้วไม่หาย ปิดแท็บแล้วหาย เหมือนเดิม)
const PROJECT_KEY = "saReport.react.project";

export function useReportStore() {
  const [dataset, setDataset] = useState<Dataset | null>(() => {
    try {
      const saved = JSON.parse(readStorage("session", CSV_KEY) || "null");
      return saved ? buildDataset(saved.text, saved.fileName, saved.fileSize, saved.loadedAt) : null;
    } catch { return null; }
  });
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
    setProjectFilterState("all");
    try {
      sessionStorage.setItem(CSV_KEY, JSON.stringify({ text, fileName, fileSize, loadedAt: ds.loadedAt }));
      sessionStorage.removeItem(PROJECT_KEY);
    } catch { /* ไฟล์ใหญ่เกิน sessionStorage: ใช้ได้แต่ refresh แล้วต้องโหลดใหม่ */ }
    return ds;
  }, []);

  const reset = useCallback(() => {
    setDataset(null);
    setProjectFilterState("all");
    try { sessionStorage.removeItem(CSV_KEY); sessionStorage.removeItem(PROJECT_KEY); } catch { /* ignore */ }
  }, []);

  const stories = useMemo(() => (dataset ? classifyRows(dataset, "story", projectFilter) : []), [dataset, projectFilter]);
  const analysis = useMemo(() => (dataset ? analyze(dataset, projectFilter) : null), [dataset, projectFilter]);
  const isMultiProjectView = projectFilter === "all" && projects.length > 1;

  return { dataset, projects, projectFilter, setProjectFilter, loadText, reset, stories, analysis, isMultiProjectView };
}

export type ReportStore = ReturnType<typeof useReportStore>;
