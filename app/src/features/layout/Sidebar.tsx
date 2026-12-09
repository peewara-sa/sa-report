import { useEffect, useState } from "react";
import { BarChart3, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Sparkles, Sun } from "lucide-react";
import { readStorage } from "@/lib/safeStorage";
import { cn } from "@/lib/utils";
import type { ThemePref } from "@/lib/theme";
import { NAV, type TabKey } from "./nav";

const COLLAPSE_KEY = "saReport.sidebarCollapsed";
const GLASS_KEY = "saReport.glass";

export function Sidebar({ active, onSelect, theme, onTheme }: {
  active: TabKey;
  onSelect: (key: TabKey) => void;
  theme: ThemePref;
  onTheme: (t: ThemePref) => void;
}) {
  const themes: { value: ThemePref; icon: typeof Sun; label: string }[] = [
    { value: "light", icon: Sun, label: "สว่าง" },
    { value: "dark", icon: Moon, label: "มืด" },
    { value: "system", icon: Monitor, label: "ตามระบบ" },
  ];
  // พับ sidebar เหลือแค่ไอคอน · จำสถานะไว้ใน localStorage
  const [collapsed, setCollapsedState] = useState(() => readStorage("local", COLLAPSE_KEY) === "1");
  const setCollapsed = (v: boolean) => {
    setCollapsedState(v);
    try { localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0"); } catch { /* ignore */ }
  };
  // โหมด Glass: เปิด/ปิดได้ · จำไว้ใน localStorage (index.html ตั้งค่าก่อน render กันจอกระพริบ)
  const [glass, setGlassState] = useState(() => readStorage("local", GLASS_KEY) === "1");
  useEffect(() => { document.documentElement.toggleAttribute("data-glass", glass); }, [glass]);
  const setGlass = (v: boolean) => {
    setGlassState(v);
    try { localStorage.setItem(GLASS_KEY, v ? "1" : "0"); } catch { /* ignore */ }
  };
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? "ขยายแถบเมนู" : "ย่อแถบเมนู";
  return (
    <aside data-collapsed={collapsed || undefined}
      className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col justify-between border-r bg-surface transition-[width] duration-200 md:flex print:hidden", collapsed ? "w-[60px]" : "w-60")}
      aria-label="แถบเมนูหลัก">
      <div>
        <div className={cn("flex items-center border-b py-[18px]", collapsed ? "flex-col gap-3 px-0 py-3" : "gap-3 pr-3 pl-5")}>
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-strong text-[var(--bg-card)]" aria-hidden>
            <BarChart3 className="size-4" />
          </div>
          {!collapsed && <div className="flex-1 truncate font-semibold text-strong">Requirement Report</div>}
          <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={toggleLabel} aria-expanded={!collapsed}
            data-tip={toggleLabel} data-tip-side="right"
            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-subtle transition hover:bg-hover hover:text-strong">
            <ToggleIcon className="size-4" />
          </button>
        </div>
        <nav className={cn("flex flex-col gap-0.5", collapsed ? "items-center px-2 py-3" : "p-3")} aria-label="หมวดรายงาน">
          {NAV.map(({ key, label, icon: Icon, ready }) => (
            <button
              key={key}
              type="button"
              disabled={!ready}
              aria-current={active === key ? "page" : undefined}
              onClick={() => onSelect(key)}
              title={ready || collapsed ? undefined : "ยังอยู่ในเวอร์ชันเดิม (index.html) · จะย้ายมาใน phase ถัดไป"}
              aria-label={collapsed ? label : undefined}
              data-tip={collapsed ? label : undefined} data-tip-side="right"
              className={cn(
                "group relative flex h-10 cursor-pointer items-center rounded-md text-left",
                collapsed ? "w-10 justify-center" : "gap-3 px-3",
                " text-[14px] text-muted-foreground transition hover:bg-hover hover:text-strong disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent",
                active === key && "bg-card font-semibold text-strong shadow-[inset_0_0_0_1px_var(--line)] before:absolute before:left-0 before:h-5 before:w-[3px] before:rounded-full before:bg-primary",
              )}
            >
              <Icon className="size-[17px] shrink-0" aria-hidden />
              {!collapsed && <span className="flex-1 truncate">{label}</span>}
              {!ready && !collapsed && <span className="rounded border px-1.5 text-[10.5px] text-subtle">เดิม</span>}
            </button>
          ))}
        </nav>
      </div>
      <div className={cn("flex items-center gap-2 border-t py-3", collapsed ? "flex-col justify-center px-0" : "justify-between px-4")}>
        {!collapsed && <span className="text-[12px] text-subtle">ธีม</span>}
        <button type="button" onClick={() => setGlass(!glass)} aria-pressed={glass} aria-label="สไตล์กระจก (Glass)"
          data-tip={glass ? "ปิดสไตล์กระจก (Glass)" : "เปิดสไตล์กระจก (Glass)"} data-tip-side={collapsed ? "right" : undefined}
          className={cn("grid size-8 cursor-pointer place-items-center rounded-md border text-subtle transition hover:text-strong aria-pressed:border-primary/50 aria-pressed:bg-brand-soft aria-pressed:text-primary", !collapsed && "ml-auto")}>
          <Sparkles className="size-3.5" />
        </button>
        <div role="group" aria-label="เลือกธีม" className={cn("inline-flex rounded-md border bg-card p-0.5", collapsed && "flex-col")}>
          {themes.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === value}
              aria-label={`ธีม${label}`}
              data-tip={`ธีม${label}`} data-tip-side={collapsed ? "right" : undefined}
              onClick={() => onTheme(value)}
              className="grid size-7 cursor-pointer place-items-center rounded-[5px] text-subtle transition hover:text-strong aria-pressed:bg-hover aria-pressed:text-strong"
            >
              <Icon className="size-3.5" />
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
