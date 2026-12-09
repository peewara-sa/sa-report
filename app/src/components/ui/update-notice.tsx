import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

// แจ้งเตือนเมื่อมีการ deploy เวอร์ชันใหม่: เช็ก version.json ทุก 5 นาที และตอนกลับมาที่แท็บ
// ใช้เฉพาะตอนเปิดผ่านเว็บ (http/https) · เปิดจากไฟล์ในเครื่องไม่ต้องเช็ก
const CHECK_MS = 5 * 60 * 1000;

export function UpdateNotice() {
  const [available, setAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (!/^https?:/.test(location.protocol)) return;
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const { build } = await res.json();
        if (build && build !== __BUILD_ID__) { setAvailable(true); setDismissed(false); }
      } catch { /* ออฟไลน์ ข้ามไป */ }
    };
    const id = window.setInterval(check, CHECK_MS);
    const onVis = () => check();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    const first = window.setTimeout(check, 10_000);
    return () => { stop = true; clearInterval(id); clearTimeout(first); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); };
  }, []);
  if (!available || dismissed) return null;
  return (
    <div role="status" data-no-export
      className="update-notice fixed top-[76px] left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border bg-card py-1.5 pr-1.5 pl-4 text-[13px] text-strong shadow-[0_6px_20px_rgba(0,0,0,0.14)] print:hidden">
      <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
      มีเวอร์ชันใหม่มา กรุณา Refresh
      <button type="button" onClick={() => location.reload()}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[12.5px] font-medium text-[var(--on-accent)] hover:opacity-90">
        <RefreshCw className="size-3.5" />Refresh
      </button>
      <button type="button" onClick={() => setDismissed(true)} aria-label="ปิดการแจ้งเตือน"
        className="grid size-7 cursor-pointer place-items-center rounded-full text-subtle hover:bg-hover hover:text-strong">
        <X className="size-3.5" />
      </button>
    </div>
  );
}
