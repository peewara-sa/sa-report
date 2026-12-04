// วันที่แบบ "เลขวัน" (จำนวนวันนับจาก 1970-01-01 UTC) ไม่สน timezone / เวลา — ยกมาจากเวอร์ชันเดิม
export type Day = number;

export function isoToDay(iso: string | undefined | null): Day | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null;
}
export const dateToDay = (date: Date | null | undefined): Day | null =>
  date ? Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5 : null;
export const dayToIso = (day: Day) => new Date(day * 864e5).toISOString().slice(0, 10);
// เลขวัน → Date เวลาเที่ยงคืนตามเครื่อง (ใช้กับ Calendar)
export const dayToLocalDate = (day: Day) => {
  const d = new Date(day * 864e5);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export function formatDay(day: Day | null | undefined) {
  if (day == null) return "-";
  return new Date(day * 864e5).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });
}

const MONTH_INDEX = new Map(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].map((m, i) => [m, i]));

// อ่านวันที่จาก Jira เช่น "03/Dec/26 4:45 PM" · อย่างอื่นลอง new Date()
export function parseJiraDate(value: unknown): Date | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const m = text.match(/^(\d{1,2})\/([A-Za-z]{3})\/(\d{2}|\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (m) {
    const day = Number(m[1]);
    const month = MONTH_INDEX.get(m[2].toLowerCase());
    const rawYear = Number(m[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    let hour = Number(m[4] || 0);
    const minute = Number(m[5] || 0);
    const second = Number(m[6] || 0);
    const period = String(m[7] || "").toUpperCase();
    if (month == null || day < 1 || hour > 23 || minute > 59 || second > 59) return null;
    if (period && hour > 12) return null;
    if (period === "PM" && hour < 12) hour += 12;
    if (period === "AM" && hour === 12) hour = 0;
    const date = new Date(year, month, day, hour, minute, second);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
    return date;
  }
  const fallback = new Date(text);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}
