import { useEffect, useState } from "react";

// ตัวเลขนับขึ้นตอนแสดงครั้งแรก (~0.6 วินาที) · ข้อความที่ไม่ใช่ตัวเลขล้วนแสดงตามเดิม · ปิดเมื่อผู้ใช้ตั้งค่าลดการเคลื่อนไหว
export function CountUp({ text, duration = 600 }: { text: string; duration?: number }) {
  const m = /^(\d[\d,]*)$/.exec(text.trim());
  const target = m ? Number(m[1].replace(/,/g, "")) : NaN;
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const animate = Number.isFinite(target) && target > 0 && !reduce;
  const [n, setN] = useState(animate ? 0 : target);
  useEffect(() => {
    if (!animate) { setN(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animate, duration]);
  if (!Number.isFinite(target)) return <>{text}</>;
  return <>{n.toLocaleString("en-US")}</>;
}
