import { useEffect, useState, useSyncExternalStore } from "react";
import { readStorage } from "./safeStorage";

export type ThemePref = "system" | "light" | "dark";
const KEY = "saReport.theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function resolve(pref: ThemePref): "light" | "dark" {
  return pref === "system" ? (media().matches ? "dark" : "light") : pref;
}

// ตั้ง data-theme บน <html> ตามที่เลือก (ค่าเริ่มต้น = ตามระบบ เหมือนเวอร์ชันเดิม)
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(() => (readStorage("local", KEY) as ThemePref) || "system");
  useEffect(() => {
    const apply = () => { document.documentElement.dataset.theme = resolve(pref); };
    apply();
    try { localStorage.setItem(KEY, pref); } catch { /* ignore */ }
    const m = media();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, [pref]);
  return { pref, setPref, resolved: resolve(pref) };
}

// ค่า "light" | "dark" ปัจจุบัน (อ่านจาก data-theme) ให้ chart วาดใหม่เมื่อเปลี่ยนธีม
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
export const useResolvedTheme = () => useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme || "light");
