import { useEffect, useMemo, useRef, useState } from "react";
import { FilterUniverseContext, buildUniverse } from "@/lib/filterUniverse";
import { useReportStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { readStorage } from "@/lib/safeStorage";
import { Sidebar } from "@/features/layout/Sidebar";
import { Header } from "@/features/layout/Header";
import { ProjectPick } from "@/features/layout/ProjectPick";
import { NAV, type TabKey } from "@/features/layout/nav";
import { UploadCard } from "@/features/upload/UploadCard";
import { SprintTab } from "@/features/sprint/SprintTab";
import { OverviewTab } from "@/features/report/OverviewTab";
import { BrTab } from "@/features/report/BrTab";
import { StoryTab } from "@/features/report/StoryTab";
import { TraceTab } from "@/features/trace/TraceTab";
import { OverflowTooltip } from "@/components/ui/overflow-tooltip";
import { BackToTop } from "@/components/ui/back-to-top";
import { UpdateNotice } from "@/components/ui/update-notice";

const TAB_KEY = "saReport.react.tab";

export default function App() {
  const store = useReportStore();
  const { pref, setPref } = useTheme();
  const [tab, setTabState] = useState<TabKey>(() => {
    const saved = readStorage("session", TAB_KEY) as TabKey | null;
    return saved && NAV.some((n) => n.key === saved && n.ready) ? saved : "overview";
  });
  const setTab = (t: TabKey) => {
    setTabState(t);
    try { sessionStorage.setItem(TAB_KEY, t); } catch { /* ignore */ }
    window.scrollTo({ top: 0 });
  };
  const meta = NAV.find((n) => n.key === tab)!;
  const mainRef = useRef<HTMLElement>(null);
  const projectLabel = store.projects.length > 1
    ? (store.projectFilter === "all" ? "ทุกโปรเจค" : store.projects.find((p) => p.id === store.projectFilter)?.name || store.projectFilter)
    : store.projects[0]?.name || "";

  // toast เล็ก ๆ มุมล่าง
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const showToast = (m: string) => { setToast(m); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(null), 2600); };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const a = store.analysis;
  const viewKey = `${store.dataset?.loadedAt}-${store.projectFilter}`;

  let content: React.ReactNode;
  if (!store.dataset || !a) content = <UploadCard store={store} />;
  else if (store.isMultiProjectView && tab !== "overview") content = <ProjectPick store={store} tabLabel={meta.label} />;
  else if (tab === "overview") content = <OverviewTab key={viewKey} a={a} store={store} />;
  else if (tab === "br") content = <BrTab key={viewKey} a={a} onToast={showToast} />;
  else if (tab === "story") content = <StoryTab key={viewKey} a={a} onToast={showToast} />;
  else if (tab === "trace") content = <TraceTab key={viewKey} a={a} />;
  else content = <SprintTab key={viewKey} store={store} />;

  const universe = useMemo(() => buildUniverse(store.dataset), [store.dataset]);

  return (
    <FilterUniverseContext.Provider value={universe}>
    <div className="flex min-h-dvh">
      <Sidebar active={tab} onSelect={setTab} theme={pref} onTheme={setPref} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header store={store} tab={tab} onToast={showToast} mainRef={mainRef} />
        <MobileNav active={tab} onSelect={setTab} />
        <main id="main" ref={mainRef} className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-7">
          {store.dataset && (
            // หัวรายงาน: แสดงเฉพาะตอน Export รูป / พิมพ์ PDF
            <div className="report-meta mb-4 hidden flex-wrap items-end justify-between gap-2 border-b pb-3">
              <div>
                <div className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Requirement Report</div>
                <div className="text-[20px] font-semibold text-strong">{meta.label}{projectLabel && ` · ${projectLabel}`}</div>
              </div>
              <div className="text-right text-[12px] text-muted-foreground">
                <div>ไฟล์ {store.dataset.fileName}</div>
                <div>ออกรายงานเมื่อ {new Date().toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}</div>
              </div>
            </div>
          )}
          {content}
        </main>
      </div>
      <OverflowTooltip />
      <BackToTop />
      <UpdateNotice />
      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-strong px-4 py-2.5 text-[13px] text-[var(--bg-card)] shadow-lg">{toast}</div>
      )}
    </div>
    </FilterUniverseContext.Provider>
  );
}

// จอแคบ: เมนูแท็บแนวนอนแทน sidebar
function MobileNav({ active, onSelect }: { active: TabKey; onSelect: (k: TabKey) => void }) {
  return (
    <nav className="flex gap-1 overflow-x-auto border-b bg-surface px-3 py-2 md:hidden" aria-label="หมวดรายงาน">
      {NAV.filter((n) => n.ready).map(({ key, label, icon: Icon }) => (
        <button key={key} type="button" onClick={() => onSelect(key)} aria-current={active === key ? "page" : undefined}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-strong aria-[current=page]:shadow-[inset_0_0_0_1px_var(--line)]">
          <Icon className="size-4" />{label}
        </button>
      ))}
    </nav>
  );
}
