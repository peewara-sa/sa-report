import { BarChart3, Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ThemePref } from "@/lib/theme";
import { NAV, type TabKey } from "./nav";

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
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between border-r bg-surface md:flex" aria-label="แถบเมนูหลัก">
      <div>
        <div className="flex items-center gap-3 border-b px-5 py-[18px]">
          <div className="grid size-8 place-items-center rounded-lg bg-strong text-[var(--bg-card)]" aria-hidden>
            <BarChart3 className="size-4" />
          </div>
          <div className="font-semibold text-strong">Requirement Report</div>
        </div>
        <nav className="flex flex-col gap-0.5 p-3" aria-label="หมวดรายงาน">
          {NAV.map(({ key, label, icon: Icon, ready }) => (
            <button
              key={key}
              type="button"
              disabled={!ready}
              aria-current={active === key ? "page" : undefined}
              onClick={() => onSelect(key)}
              title={ready ? undefined : "ยังอยู่ในเวอร์ชันเดิม (index.html) · จะย้ายมาใน phase ถัดไป"}
              className={cn(
                "group relative flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-left text-[14px] text-muted-foreground transition hover:bg-hover hover:text-strong disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent",
                active === key && "bg-card font-semibold text-strong shadow-[inset_0_0_0_1px_var(--line)] before:absolute before:left-0 before:h-5 before:w-[3px] before:rounded-full before:bg-primary",
              )}
            >
              <Icon className="size-[17px]" aria-hidden />
              <span className="flex-1 truncate">{label}</span>
              {!ready && <span className="rounded border px-1.5 text-[10.5px] text-subtle">เดิม</span>}
            </button>
          ))}
        </nav>
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
        <span className="text-[12px] text-subtle">ธีม</span>
        <div role="group" aria-label="เลือกธีม" className="inline-flex rounded-md border bg-card p-0.5">
          {themes.map(({ value, icon: Icon, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === value}
              title={label}
              aria-label={label}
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
