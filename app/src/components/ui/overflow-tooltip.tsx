import { useEffect, useRef, useState } from "react";

// Tooltip กลางของทั้งแอป: ชี้ที่ข้อความที่ถูกตัด (… / line-clamp) แล้วโชว์ข้อความเต็ม
// · โผล่เฉพาะตอนข้อความถูกตัดจริง · ถ้า element มี title จะใช้ title (ละเอียดกว่า) และกัน native tooltip ซ้อน
// · กราฟ ECharts เรียก showOverflowTip / hideOverflowTip ได้ตรง ๆ

type Tip = { text: string; x: number; y: number; below?: boolean; right?: { top: number; bottom: number } } | null;
let setTipExternal: ((t: Tip) => void) | null = null;

export function showOverflowTip(text: string, x: number, y: number) { setTipExternal?.({ text, x, y }); }
export function hideOverflowTip() { setTipExternal?.(null); }

function isTruncated(el: HTMLElement): boolean {
  const cs = getComputedStyle(el);
  const clamp = cs.getPropertyValue("-webkit-line-clamp");
  if (clamp && clamp !== "none") return el.scrollHeight > el.clientHeight + 1;
  if (cs.textOverflow === "ellipsis" || cs.overflowX === "hidden") return el.scrollWidth > el.clientWidth + 1;
  return false;
}

// data-tip="ข้อความ" = โชว์เสมอ (เช่นไอคอนใน sidebar ที่พับอยู่) · data-tip-side="right" = โผล่ทางขวา
function findTruncated(start: EventTarget | null): HTMLElement | null {
  let node = start instanceof Element ? start : null;
  while (node && !(node instanceof HTMLElement)) node = node.parentElement;
  let el = node as HTMLElement | null;
  for (let i = 0; el && i < 5; i++, el = el.parentElement) {
    if (el.dataset.tip) return el;
    if (el.dataset.noOverflowTip !== undefined) return null;
    if (el.tagName === "BODY" || el.tagName === "TABLE" || el.tagName === "MAIN") return null;
    const cs = getComputedStyle(el);
    const clamp = cs.getPropertyValue("-webkit-line-clamp");
    if (cs.textOverflow === "ellipsis" || (clamp && clamp !== "none")) return isTruncated(el) ? el : null;
  }
  return null;
}

export function OverflowTooltip() {
  const [tip, setTip] = useState<Tip>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    setTipExternal = setTip;
    let current: HTMLElement | null = null;
    let savedTitle: string | null = null;
    let timer: number | undefined;

    const restore = () => {
      if (current && savedTitle !== null) current.setAttribute("title", savedTitle);
      current = null; savedTitle = null;
    };
    let lastTarget: EventTarget | null = null;
    const onOver = (e: MouseEvent) => {
      if (e.type === "mousemove" && e.target === lastTarget) return;
      lastTarget = e.target;
      const el = findTruncated(e.target);
      if (el === current) return;
      window.clearTimeout(timer);
      restore();
      if (!el) { setTip(null); return; }
      current = el;
      const title = el.getAttribute("title");
      if (title) { savedTitle = title; el.removeAttribute("title"); }
      const text = (el.dataset.tip || title || el.innerText || el.textContent || "").trim();
      if (!text) return;
      const r = el.getBoundingClientRect();
      const next: Tip = el.dataset.tipSide === "right"
        ? { text, x: r.right + 8, y: r.top, right: { top: r.top, bottom: r.bottom } }
        : { text, x: r.left, y: r.bottom, below: true };
      timer = window.setTimeout(() => setTip(next), el.dataset.tip ? 120 : 250);
    };
    const hide = () => { window.clearTimeout(timer); restore(); setTip(null); lastTarget = null; };
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mousemove", onOver, { passive: true });
    document.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    document.addEventListener("mousedown", hide);
    return () => {
      hide();
      setTipExternal = null;
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mousemove", onOver);
      document.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
      document.removeEventListener("mousedown", hide);
    };
  }, []);

  // จัดตำแหน่งไม่ให้หลุดขอบจอ
  useEffect(() => {
    if (!tip || !boxRef.current) { setPos(null); return; }
    const b = boxRef.current.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    let left = Math.min(Math.max(8, tip.x), vw - b.width - 8);
    let top = tip.below ? tip.y + 6 : tip.y + 14;
    if (top + b.height > vh - 8) top = (tip.below ? tip.y - 6 - 20 : tip.y - 10) - b.height;
    if (tip.right) { setPos({ left: tip.x, top: Math.max(8, (tip.right.top + tip.right.bottom) / 2 - b.height / 2) }); return; }
    if (!tip.below) left = Math.min(Math.max(8, tip.x + 12), vw - b.width - 8);
    setPos({ left, top: Math.max(8, top) });
  }, [tip]);

  if (!tip) return null;
  return (
    <div ref={boxRef} role="tooltip"
      className="pointer-events-none fixed z-[100] max-w-[420px] rounded-md border border-line-strong bg-card px-2.5 py-1.5 text-[12.5px] leading-snug whitespace-pre-line break-words text-strong shadow-[0_4px_14px_rgba(0,0,0,0.12)] print:hidden"
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: -9999 }}>
      {tip.text}
    </div>
  );
}
