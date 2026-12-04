const numberFmt = new Intl.NumberFormat("th-TH");
const percentFmt = new Intl.NumberFormat("th-TH", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatNumber = (value: number) => numberFmt.format(value);
export const formatPercent = (value: number) => `${percentFmt.format(value)}%`;
export const percent = (value: number, total: number) => (total ? (value / total) * 100 : 0);

export function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

// ตัด prefix แบบ [D2S][SIN26006] ออกให้ชื่อโปรเจคสั้นลง
export const shortName = (name: string) => name.replace(/^(\s*\[[^\]]*\])+\s*/, "") || name;

// Story Point: 13.0 → 13 · 0.5 → 0.5 · ไม่ใช่ตัวเลขคืนค่าเดิม
export function formatPoints(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const n = Number(text.replace(/,/g, ""));
  return Number.isFinite(n) ? new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(n) : text;
}
