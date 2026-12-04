import { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/format";
import type { SprintSeries, SprintStat } from "@/lib/sprint";

// กราฟแท่งต่อ Sprint (Done / ยกไป / ยังไม่ Done) + แถบโค้ง Story ที่ถูกยก — วาดด้วย SVG เหมือนเวอร์ชันเดิม
export function SprintFlowChart({ series, focus, onFocus }: { series: SprintSeries; focus: number | null; onFocus: (num: number) => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tip, setTip] = useState<{ s: SprintStat; x: number; y: number } | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w: W, h: H } = size;
  const sprints = series.sprints;
  const narrow = W < 520;
  const m = { l: narrow ? 30 : 40, r: 8, t: 26, b: 30 };
  const iw = Math.max(0, W - m.l - m.r);
  const ih = Math.max(0, H - m.t - m.b);
  const maxTotal = Math.max(1, ...sprints.map((s) => s.done + s.carry + s.open));
  const tickStep = maxTotal <= 10 ? 2 : maxTotal <= 25 ? 5 : maxTotal <= 60 ? 10 : Math.ceil(maxTotal / 50) * 10;
  const top = Math.ceil(maxTotal / tickStep) * tickStep;
  const step = sprints.length ? iw / sprints.length : 0;
  const bw = Math.max(10, Math.min(54, step * 0.42));
  const y = (v: number) => m.t + ih - (v / top) * ih;
  const x = (i: number) => m.l + step * i + step / 2 - bw / 2;
  const indexOf = new Map(sprints.map((s, i) => [s.num, i]));
  const dimCls = (on: boolean) => (on ? "opacity-[0.28]" : "");

  const ticks: number[] = [];
  for (let t = 0; t <= top; t += tickStep) ticks.push(t);

  // แถบโค้ง: ออกจากส่วน "ยกไป" ของ Sprint ต้นทาง ไปลงฐานของ Sprint ปลายทาง
  const ribbons: { d: string; title: string; dim: boolean }[] = [];
  const outUsed = new Map<number, number>();
  const inUsed = new Map<number, number>();
  series.flows.forEach((flow) => {
    const i = indexOf.get(flow.from);
    const j = indexOf.get(flow.to);
    if (i === undefined || j === undefined) return;
    const src = sprints[i];
    if (!src.carry) return;
    const carryTop = y(src.done + src.carry);
    const h = y(src.done) - carryTop;
    const usedOut = outUsed.get(flow.from) || 0;
    const s0 = carryTop + h * usedOut;
    const s1 = s0 + h * (flow.count / src.carry);
    outUsed.set(flow.from, usedOut + flow.count / src.carry);
    const usedIn = inUsed.get(flow.to) || 0;
    const t1 = y(0) - usedIn;
    const t0 = t1 - (flow.count / top) * ih;
    inUsed.set(flow.to, usedIn + (flow.count / top) * ih);
    const x0 = x(i) + bw;
    const x1 = x(j);
    const cx = (x0 + x1) / 2;
    ribbons.push({
      d: `M${x0},${s0} C${cx},${s0} ${cx},${t0} ${x1},${t0} L${x1},${t1} C${cx},${t1} ${cx},${s1} ${x0},${s1}Z`,
      title: `${formatNumber(flow.count)} Story จาก Sprint ${flow.from} → Sprint ${flow.to}`,
      dim: focus !== null && focus !== flow.from && focus !== flow.to,
    });
  });

  const segFill = { done: "var(--c-status-done)", carry: "var(--c-sprint-carry)", open: "var(--c-unassigned)" } as const;

  return (
    <div ref={boxRef} className="relative h-[280px] md:h-[340px]" onMouseLeave={() => setTip(null)}>
      {W > 0 && H > 0 && (
        <svg className="absolute inset-0 size-full overflow-visible" role="img" aria-label="กราฟแท่งจำนวน User Story ต่อ Sprint แยกตามปิดได้และยกไป">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line-subtle)" />
              <text x={m.l - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill="var(--subtle)">{t}</text>
            </g>
          ))}
          {ribbons.map((r, k) => (
            <path key={k} d={r.d} className={dimCls(r.dim)} fill="color-mix(in srgb, var(--c-sprint-carry) 16%, transparent)"><title>{r.title}</title></path>
          ))}
          {sprints.map((s, i) => {
            const X = x(i);
            const segs = (["done", "carry", "open"] as const).map((k) => [k, s[k]] as const).filter(([, v]) => v > 0);
            const dim = focus !== null && focus !== s.num;
            const total = s.done + s.carry + s.open;
            let base = 0;
            return (
              <g key={s.num}>
                {segs.map(([kind, v], si) => {
                  const y0 = y(base + v);
                  const y1 = y(base) - (base ? 2 : 0);
                  const h = Math.max(1, y1 - y0);
                  const r = si === segs.length - 1 ? Math.min(4, h) : 0;
                  base += v;
                  return r ? (
                    <path key={kind} className={dimCls(dim)} fill={segFill[kind]} d={`M${X},${y1} V${y0 + r} Q${X},${y0} ${X + r},${y0} H${X + bw - r} Q${X + bw},${y0} ${X + bw},${y0 + r} V${y1}Z`} />
                  ) : (
                    <rect key={kind} className={dimCls(dim)} fill={segFill[kind]} x={X} y={y0} width={bw} height={h} />
                  );
                })}
                <text x={X + bw / 2} y={y(total) - 8} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="var(--text-strong)">{formatNumber(total)}</text>
                <text x={X + bw / 2} y={H - 10} textAnchor="middle" fontSize={12} fill={focus === s.num ? "var(--text-strong)" : "var(--subtle)"} fontWeight={focus === s.num ? 700 : 400}>
                  {narrow ? "S" : "Sprint "}{s.num}
                </text>
                <rect
                  x={m.l + step * i} y={m.t} width={step} height={ih + m.b}
                  tabIndex={0} role="button"
                  aria-label={`Sprint ${s.num}: ทั้งหมด ${total}, ปิดได้ ${s.done}, ยกไป ${s.carry}${s.open ? `, ยังไม่ Done ${s.open}` : ""}`}
                  className="cursor-pointer fill-transparent outline-none hover:fill-[rgba(23,33,43,0.035)] focus-visible:stroke-[var(--accent)] focus-visible:stroke-2 dark:hover:fill-[rgba(255,255,255,0.03)]"
                  onClick={() => onFocus(s.num)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFocus(s.num); } }}
                  onMouseMove={(e) => {
                    const box = boxRef.current!.getBoundingClientRect();
                    setTip({ s, x: e.clientX - box.left, y: e.clientY - box.top });
                  }}
                />
              </g>
            );
          })}
        </svg>
      )}
      {tip && (
        <div
          className="pointer-events-none absolute z-10 flex min-w-44 flex-col gap-0.5 rounded-md border bg-elevated px-3 py-2 text-[12px] shadow-lg"
          style={{ left: tip.x + 14 + 190 > W ? tip.x - 204 : tip.x + 14, top: Math.max(0, tip.y - 10) }}
        >
          <strong className="text-strong">{tip.s.name} · {formatNumber(tip.s.done + tip.s.carry + tip.s.open)} Story</strong>
          <span>รับมาจาก Sprint ก่อน: {formatNumber(tip.s.carriedIn)}</span>
          <span>ปิด Done ได้: {formatNumber(tip.s.done)}</span>
          <span>ยกไป Sprint ถัดไป: {formatNumber(tip.s.carry)}</span>
          {tip.s.open > 0 && <span>ยังไม่ Done: {formatNumber(tip.s.open)}</span>}
        </div>
      )}
    </div>
  );
}
