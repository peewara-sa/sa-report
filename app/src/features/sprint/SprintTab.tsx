import { readStorage } from "@/lib/safeStorage";
import { useMemo, useState } from "react";
import { CalendarX2, Gauge, ListEnd } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildSprintMoves, computeSprintOverdue, loadSprintDates, saveSprintDates, type AllSprintDates, type SprintDates } from "@/lib/sprint";
import { formatNumber } from "@/lib/format";
import type { ReportStore } from "@/lib/store";
import { MovesView, type JourneyFilter } from "./MovesView";
import { OverdueView } from "./OverdueView";
import { VelocityView } from "./VelocityView";

type View = "moves" | "velocity" | "overdue";
const VIEW_KEY = "saReport.react.sprintView";

export function SprintTab({ store }: { store: ReportStore }) {
  const { stories, projects, dataset, analysis } = store;
  const refs = useMemo(() => ({
    index: analysis?.issueIndex ?? new Map(), showEpic: !!analysis?.hasEpic, showCr: !!analysis?.hasCr,
  }), [analysis]);
  const data = useMemo(() => buildSprintMoves(stories, projects), [stories, projects]);
  const [seriesKey, setSeriesKey] = useState<string | null>(null);
  const series = data.series.find((s) => s.key === seriesKey) || data.series[0] || null;

  const [view, setViewState] = useState<View>(() => (readStorage("session", VIEW_KEY) as View) || "moves");
  const setView = (v: View) => { setViewState(v); try { sessionStorage.setItem(VIEW_KEY, v); } catch { /* ignore */ } };

  // ตัวกรองตาราง "ประวัติ Sprint ของ Story" (ใช้ร่วมกับการคลิกจากแท็บเกินกำหนด)
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<JourneyFilter[]>(["moved"]);
  const [focus, setFocus] = useState<number | null>(null);

  const [allDates, setAllDates] = useState<AllSprintDates>(loadSprintDates);
  const dates: SprintDates = (series && allDates[series.key]) || {};
  const saveDates = (next: SprintDates) => {
    if (!series) return;
    const all = { ...loadSprintDates() };
    if (Object.keys(next).length) all[series.key] = next; else delete all[series.key];
    saveSprintDates(all);
    setAllDates(all);
  };

  const [base, setBase] = useState<"first" | "last">("first");
  const overdue = useMemo(() => (series ? computeSprintOverdue(series, dates, base) : null), [series, dates, base]);

  if (!series) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
        {stories.length && dataset?.detected.sprint.length === 0
          ? "ไม่พบคอลัมน์ Sprint ในไฟล์ จึงยังดูการโยกย้าย Sprint ไม่ได้"
          : "ไม่พบ User Story ที่มีชื่อ Sprint (ต้องลงท้ายด้วยเลข Sprint เช่น Sprint 3)"}
      </div>
    );
  }

  const lateCount = overdue && overdue.datedSprints ? overdue.rows.length : 0;

  return (
    <Tabs value={view} onValueChange={(v) => setView(v as View)} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 border-b">
        <TabsList className="border-b-0">
          <TabsTrigger value="moves"><ListEnd />การยก Sprint</TabsTrigger>
          <TabsTrigger value="velocity"><Gauge />Velocity</TabsTrigger>
          <TabsTrigger value="overdue">
            <CalendarX2 />เกินกำหนด
            {lateCount > 0 && <span className="rounded-full bg-blocked px-1.5 text-[11px] leading-[18px] font-semibold text-white tabular">{formatNumber(lateCount)}</span>}
          </TabsTrigger>
        </TabsList>
        {data.series.length > 1 && (
          <Select value={series.key} onValueChange={(k) => { setSeriesKey(k); setFocus(null); }}>
            <SelectTrigger className="mb-1.5 ml-auto w-auto max-w-96" aria-label="เลือกชุด Sprint"><SelectValue /></SelectTrigger>
            <SelectContent align="end">
              {data.series.map((s) => (
                <SelectItem key={s.key} value={s.key}>
                  {s.project ? `${s.project} ${s.sprintSet}` : s.sprintSet} · ยกข้าม {formatNumber(s.movedCount)} Story
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <TabsContent value="moves" className="outline-none">
        <MovesView
          series={series}
          query={query} setQuery={setQuery}
          filter={filter} setFilter={setFilter}
          focus={focus} setFocus={setFocus}
          refs={refs}
        />
      </TabsContent>
      <TabsContent value="velocity" className="outline-none">
        <VelocityView series={series} />
      </TabsContent>
      <TabsContent value="overdue" className="outline-none">
        {overdue && (
          <OverdueView
            series={series}
            result={overdue}
            base={base}
            setBase={setBase}
            dates={dates}
            onSaveDates={saveDates}
            onPickStory={(key) => {
              setQuery(key);
              setFilter([]);
              setFocus(null);
              setView("moves");
              requestAnimationFrame(() => document.getElementById("sprint-journey")?.scrollIntoView({ behavior: "smooth", block: "start" }));
            }}
          />
        )}
      </TabsContent>
    </Tabs>
  );
}
