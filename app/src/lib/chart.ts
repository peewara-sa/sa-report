import { showOverflowTip, hideOverflowTip } from "@/components/ui/overflow-tooltip";
import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, PieChart } from "echarts/charts";
import { GraphicComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";
import { escapeHtml, formatNumber, formatPercent, percent } from "./format";
import { useResolvedTheme } from "./theme";

echarts.use([BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, GraphicComponent, MarkLineComponent, SVGRenderer]);

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const resolveColor = (color: string) => {
  const m = /^var\((--[^)]+)\)$/.exec(color.trim());
  return m ? token(m[1]) : color;
};

export function chartTheme() {
  return {
    carry: token("--c-sprint-carry"), current: token("--c-sprint-current"), none: token("--c-unassigned"),
    surface: token("--bg-card"),
    text: token("--text"), strong: token("--text-strong"), muted: token("--muted"), subtle: token("--subtle"),
    grid: token("--line-subtle"), axis: token("--line"), track: token("--line-subtle"),
    tipBg: token("--bg-surface-elevated"),
    font: getComputedStyle(document.body).fontFamily,
    mono: '"JetBrains Mono", ui-monospace, monospace',
  };
}
export type ChartTheme = ReturnType<typeof chartTheme>;

export function chartTooltip(t: ChartTheme, extra: Record<string, unknown> = {}) {
  return {
    backgroundColor: t.tipBg, borderColor: t.axis, borderWidth: 1, padding: [8, 10],
    textStyle: { color: t.text, fontSize: 12, fontFamily: t.font },
    extraCssText: "box-shadow: 0 4px 14px rgba(0,0,0,0.12); border-radius: 6px;",
    confine: true,
    ...extra,
  };
}

export function tipLine(t: ChartTheme, color: string, label: string, value: number, total?: number) {
  const pct = total ? `<span style="color:${t.muted};font-family:${t.mono}">${formatPercent(percent(value, total))}</span>` : "";
  return `<div style="display:flex;align-items:center;gap:8px;margin-top:4px"><i style="width:8px;height:8px;border-radius:2px;background:${color}"></i><span style="flex:1">${escapeHtml(label)}</span><b style="font-family:${t.mono};font-weight:600">${formatNumber(value)}</b>${pct}</div>`;
}

// วาด ECharts ลงใน div · build(theme) ถูกเรียกใหม่เมื่อ deps หรือธีมเปลี่ยน
export function useEChart(
  build: (t: ChartTheme) => EChartsCoreOption,
  onClick: ((params: { dataIndex: number }) => void) | undefined,
  deps: unknown[],
) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;
  const theme = useResolvedTheme();

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, null, { renderer: "svg" });
    chartRef.current = chart;
    chart.on("click", (p) => clickRef.current?.(p as unknown as { dataIndex: number }));
    // label แกนที่ถูกตัด (overflow: truncate) → ชี้แล้วโชว์ข้อความเต็ม
    chart.on("mouseover", (p) => {
      const q = p as unknown as { componentType?: string; targetType?: string; value?: unknown; event?: { event?: MouseEvent } };
      if ((q.componentType === "xAxis" || q.componentType === "yAxis") && q.targetType === "axisLabel" && q.value != null) {
        const ev = q.event?.event;
        if (ev && labelTruncated(chart, q.componentType, String(q.value))) showOverflowTip(String(q.value), ev.clientX, ev.clientY);
      }
    });
    chart.on("mouseout", (p) => { if ((p as unknown as { targetType?: string }).targetType === "axisLabel") hideOverflowTip(); });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => { ro.disconnect(); chart.dispose(); chartRef.current = null; };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.setOption(withLabelTriggers(build(chartTheme())), { notMerge: true });
    chart.resize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, ...deps]);

  return { ref, chartRef };
}

type AxisOpt = { axisLabel?: { overflow?: string; width?: number; fontSize?: number }; triggerEvent?: boolean };
const asList = (a: unknown): AxisOpt[] => (Array.isArray(a) ? a : a ? [a] : []) as AxisOpt[];

// เปิด triggerEvent ให้แกนที่ตั้ง overflow: truncate ไว้ เพื่อรับ mouseover บน label
function withLabelTriggers(opt: EChartsCoreOption): EChartsCoreOption {
  const o = opt as { xAxis?: unknown; yAxis?: unknown };
  for (const ax of [...asList(o.xAxis), ...asList(o.yAxis)]) if (ax.axisLabel?.overflow === "truncate") ax.triggerEvent = true;
  return opt;
}

let measureCtx: CanvasRenderingContext2D | null = null;
function labelTruncated(chart: echarts.ECharts, axis: string, text: string): boolean {
  const opt = chart.getOption() as { xAxis?: unknown; yAxis?: unknown };
  const ax = asList(axis === "xAxis" ? opt.xAxis : opt.yAxis).find((a) => a.axisLabel?.overflow === "truncate");
  const width = ax?.axisLabel?.width;
  if (!width) return false;
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return true;
  measureCtx.font = `${ax?.axisLabel?.fontSize ?? 12}px ${getComputedStyle(document.body).fontFamily}`;
  return measureCtx.measureText(text).width > width;
}
