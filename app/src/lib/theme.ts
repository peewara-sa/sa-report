import { useEffect, useState, useSyncExternalStore } from "react";
import { readStorage } from "./safeStorage";

export type ThemePref = "light" | "dark";
const KEY = "saReport.theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

// มีแค่ สว่าง / มืด · ครั้งแรก (ยังไม่เคยเลือก หรือเคยเลือก "ตามระบบ" ไว้) ใช้ตามเครื่องเป็นค่าเริ่มต้น
function initial(): ThemePref {
  const saved = readStorage("local", KEY);
  if (saved === "light" || saved === "dark") return saved;
  return media().matches ? "dark" : "light";
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(initial);
  useEffect(() => {
    document.documentElement.dataset.theme = pref;
    try { localStorage.setItem(KEY, pref); } catch { /* ignore */ }
  }, [pref]);
  return { pref, setPref, resolved: pref };
}

// ค่า "light" | "dark" ปัจจุบัน (อ่านจาก data-theme) ให้ chart วาดใหม่เมื่อเปลี่ยนธีม
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
export const useResolvedTheme = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme || "light");
