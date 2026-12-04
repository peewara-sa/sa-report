// Export หน้ารายงานที่เปิดอยู่: PNG (html-to-image ทำในเบราว์เซอร์ล้วน ใช้จาก file:// ได้) และ PDF (ผ่านหน้าพิมพ์ของเบราว์เซอร์)
import { toPng } from "html-to-image";
import { dateStamp } from "./csvExport";

function prepare(on: boolean) {
  document.documentElement.toggleAttribute("data-exporting", on);
}

export async function exportPng(node: HTMLElement, fileBase: string) {
  prepare(true);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#ffffff";
  const opts = {
    pixelRatio: 2, backgroundColor: bg, cacheBust: true,
    // ไม่เอาปุ่ม / ตัวกรอง / ช่องค้นหา ไปในรูป
    filter: (n: HTMLElement) => !(n instanceof HTMLElement && n.dataset?.noExport !== undefined),
  };
  try {
    let url: string;
    try { url = await toPng(node, opts); }
    catch { url = await toPng(node, { ...opts, skipFonts: true }); } // โหลดฟอนต์ไม่ได้ (ออฟไลน์) ใช้ฟอนต์ในเครื่องแทน
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileBase}-${dateStamp()}.png`;
    document.body.appendChild(a); a.click(); a.remove();
  } finally {
    prepare(false);
  }
}

export function exportPdf() {
  window.print(); // CSS @media print ซ่อนเมนู/ปุ่ม และแสดงหัวรายงาน · เลือก "Save as PDF" ในหน้าพิมพ์
}
