import type { Analysis, Story } from "@/lib/analysis";
import { chartTooltip, resolveColor, tipLine, useEChart } from "@/lib/chart";
import { escapeHtml, formatNumber, formatPercent, percent } from "@/lib/format";
import { statusColor, statusGroupKey, STATUS_GROUPS } from "@/lib/status";
import { JiraKey } from "./JiraKey";
import { Panel, PanelHead } from "./Panel";

type Impact = Analysis["crImpact"];

export function CrImpact({ impact, totalStories }: { impact: Impact; totalStories: number }) {
  const sub = !impact.available
    ? "ไม่พบคอลัมน์ Issue link (Change) หรือ Changed Item(s) ในข้อมูล"
    : impact.groups.length
      ? `กระทบ User Story ${formatNumber(impact.affectedCount)} เรื่อง (${formatPercent(percent(impact.affectedCount, totalStories))} ของ User Story ทั้งหมด) · จาก Issue link (Change)`
      : "ยังไม่มี User Story ที่ผูกกับ Change Request (Issue link: Change)";
  return (
    <Panel className="flex flex-col gap-3">
      <PanelHead title="Change Request ที่กระทบ User Story" sub={sub}>
        <span className="rounded-md border px-2 py-0.5 text-[12px] text-muted-foreground tabular">{formatNumber(impact.groups.length)} Change Request</span>
      </PanelHead>
      {impact.groups.length > 0 && <CrChart groups={impact.groups} />}
      {!impact.available ? (
        <p className="py-4 text-center text-[13px] text-muted-foreground">ไฟล์นี้ไม่มีข้อมูล Change Request</p>
      ) : !impact.groups.length && !impact.unlinkedWithItems.length ? (
        <p className="py-4 text-center text-[13px] text-muted-foreground">ไม่พบ Change Request ที่กระทบ User Story</p>
      ) : (
        <div className="flex max-h-[560px] flex-col gap-2.5 overflow-y-auto">
          {impact.groups.map((g) => (
            <CrGroupBlock key={g.key} title={<><Tag>Change Request</Tag><JiraKey id={g.key} className="font-mono" />{g.summary && <span className="truncate text-strong" title={g.summary}>{g.summary}</span>}</>}
              meta={`${formatNumber(g.stories.length)} Story · Done ${formatNumber(g.done)}/${formatNumber(g.stories.length)}${g.status ? ` · สถานะ Change Request: ${g.status}` : ""}`} stories={g.stories} />
          ))}
          {impact.unlinkedWithItems.length > 0 && (
            <CrGroupBlock title={<><Tag warn>?</Tag><span className="text-strong">มี Changed Item(s) แต่ยังไม่ผูก Change Request</span></>} meta={`${formatNumber(impact.unlinkedWithItems.length)} Story`} stories={impact.unlinkedWithItems} />
          )}
        </div>
      )}
    </Panel>
  );
}

function Tag({ children, warn }: { children: React.ReactNode; warn?: boolean }) {
  return <span className={`shrink-0 rounded px-1.5 text-[11px] font-bold whitespace-nowrap ${warn ? "bg-[color-mix(in_srgb,var(--amber)_18%,transparent)] text-strong" : "bg-brand-soft text-primary"}`}>{children}</span>;
}

function CrGroupBlock({ title, meta, stories }: { title: React.ReactNode; meta: string; stories: Story[] }) {
  return (
    <section className="rounded-lg border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2 text-[13.5px]">{title}</div>
        <span className="text-[12px] text-subtle">{meta}</span>
      </div>
      <ul className="flex flex-col divide-y divide-line-subtle">
        {stories.map((s) => (
          <li key={s.id} className="px-3.5 py-2 text-[13px]">
            <div className="flex min-w-0 items-center gap-2">
              <i className="size-2 shrink-0 rounded-full" style={{ background: statusColor(s.status) }} title={s.status} />
              <JiraKey id={s.displayId} />
              <span className="flex-1 truncate" title={s.summary}>{s.summary || "ไม่มี Summary"}</span>
              <span className="shrink-0 text-[12px] text-subtle">{s.status}</span>
            </div>
            {s.changedItems.length > 0 && (
              <ul className="mt-1.5 ml-4 flex flex-col gap-1">
                {s.changedItems.map((it, i) => (
                  <li key={i} title={it.remark || undefined} className="flex flex-wrap items-center gap-x-2 text-[12px] text-muted-foreground">
                    <span className="text-strong">{it.name}</span>
                    {it.action && <span className="rounded bg-card px-1.5">{it.action}</span>}
                    {(it.from || it.to) && <span className="font-mono">{it.from || "-"} → {it.to || "-"}</span>}
                    {it.by && <span className="text-subtle">{it.by}</span>}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CrChart({ groups: rows }: { groups: Impact["groups"] }) {
  const sg = STATUS_GROUPS.filter((g) => rows.some((r) => r.stories.some((s) => statusGroupKey(s.status) === g.key)));
  const { ref } = useEChart((t) => ({
    animationDuration: 300,
    textStyle: { fontFamily: t.font },
    legend: { show: sg.length > 1, top: 0, left: 0, icon: "roundRect", itemWidth: 10, itemHeight: 10, itemGap: 14, textStyle: { color: t.muted, fontSize: 12 }, selectedMode: false },
    grid: { left: 0, right: 40, top: sg.length > 1 ? 32 : 4, bottom: 4, containLabel: true },
    tooltip: chartTooltip(t, {
      trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } },
      formatter: (params: { dataIndex: number }[]) => {
        const g = rows[params[0].dataIndex];
        let html = `<div style="font-weight:600">${escapeHtml(g.key)}${g.summary ? ` · ${escapeHtml(g.summary)}` : ""}</div>`;
        sg.forEach((x) => { const n = g.stories.filter((s) => statusGroupKey(s.status) === x.key).length; if (n) html += tipLine(t, resolveColor(x.color), x.label, n, g.stories.length); });
        return html;
      },
    }),
    xAxis: { type: "value", show: false },
    yAxis: { type: "category", inverse: true, data: rows.map((g) => g.key), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: t.text, fontSize: 12, fontFamily: t.mono, margin: 12 } },
    series: [
      ...sg.map((x, gi) => ({
        name: x.label, type: "bar", stack: "c", barWidth: 12,
        itemStyle: { color: resolveColor(x.color), borderColor: t.surface, borderWidth: 1 },
        data: rows.map((g) => {
          const n = g.stories.filter((s) => statusGroupKey(s.status) === x.key).length;
          const isEnd = !sg.slice(gi + 1).some((h) => g.stories.some((s) => statusGroupKey(s.status) === h.key));
          return { value: n || null, itemStyle: { borderRadius: isEnd ? [0, 4, 4, 0] : 0 } };
        }),
      })),
      { type: "bar", stack: "c", silent: true, barWidth: 12, itemStyle: { color: "transparent" }, data: rows.map(() => 0),
        label: { show: true, position: "right", color: t.strong, fontFamily: t.mono, fontSize: 12, fontWeight: 700, formatter: (p: { dataIndex: number }) => formatNumber(rows[p.dataIndex].stories.length) } },
    ],
  }), undefined, [rows]);
  return <div ref={ref} style={{ height: rows.length * 30 + (sg.length > 1 ? 40 : 12) }} className="w-full" role="img" aria-label="จำนวน User Story ต่อ Change Request แยกตามกลุ่มสถานะ" />;
}
