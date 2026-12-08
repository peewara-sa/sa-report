// Export หน้ารายงานที่เปิดอยู่: PNG (html-to-image ทำในเบราว์เซอร์ล้วน ใช้จาก file:// ได้) และ PDF (ผ่านหน้าพิมพ์ของเบราว์เซอร์)
import { toPng } from "html-to-image";
import { dateStamp } from "./csvExport";

function prepare(on: boolean) {
  document.documentElement.toggleAttribute("data-exporting", on);
}

export async function exportPng(node: HTMLElement, fileBase: string, { meta = true }: { meta?: boolean } = {}) {
  if (meta) prepare(true);
  document.documentElement.setAttribute("data-capturing", ""); // ซ่อน scrollbar ในรูป
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#ffffff";
  // ใช้ขนาดจริงของ node และล้าง margin (main มี mx-auto → จอกว้างแล้วภาพถูกเลื่อนขวาจนขาด)
  const w = Math.ceil(Math.max(node.scrollWidth, node.offsetWidth));
  const h = Math.ceil(Math.max(node.scrollHeight, node.offsetHeight));
  const opts = {
    // ทั้งหน้า: พื้นหลังสีหน้าเว็บ · การ์ด: ใช้พื้นของการ์ดเอง (มุมโค้งโปร่งใส)
    pixelRatio: 2, backgroundColor: meta ? bg : undefined, cacheBust: true, width: w, height: h,
    style: { margin: "0", maxWidth: "none", width: `${w}px`, outline: "none", boxShadow: "none" },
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
    if (meta) prepare(false);
    document.documentElement.removeAttribute("data-capturing");
  }
}

// ชื่อไฟล์จากหัวข้อการ์ด
export function cardFileBase(card: HTMLElement) {
  const title = (card.querySelector("h3, h2")?.textContent || card.querySelector("span")?.textContent || "card").trim();
  // ใช้เฉพาะตัวอักษรอังกฤษ/ตัวเลข (ชื่อไฟล์ภาษาไทยบางเบราว์เซอร์ตัดเหลือ "download")
  const ascii = title.replace(/[^A-Za-z0-9 ]+/g, " ").trim().replace(/\s+/g, "-").slice(0, 50);
  return "requirement-report-card" + (ascii ? `-${ascii}` : "");
}

export function exportPdf() {
  window.print(); // CSS @media print ซ่อนเมนู/ปุ่ม และแสดงหัวรายงาน · เลือก "Save as PDF" ในหน้าพิมพ์
}
