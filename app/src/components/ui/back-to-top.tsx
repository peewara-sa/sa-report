import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

// ปุ่มกลับขึ้นด้านบน: โผล่เมื่อเลื่อนลงเกิน 400px · มุมล่างขวา · ไม่ติดไปในรูป/PDF
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button type="button" data-no-export aria-label="กลับขึ้นด้านบน" data-tip="กลับขึ้นด้านบน"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`back-to-top fixed right-5 bottom-5 z-40 grid size-10 cursor-pointer place-items-center rounded-full border bg-card text-muted-foreground shadow-[0_4px_14px_rgba(0,0,0,0.12)] transition-all duration-200 hover:border-line-strong hover:text-strong focus-visible:ring-2 focus-visible:ring-ring/40 print:hidden ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
      tabIndex={show ? 0 : -1}>
      <ArrowUp className="size-[18px]" />
    </button>
  );
}
