// ตัวอ่าน CSV/TSV — ยกมาจากเวอร์ชันเดิมแบบตรงตัว
export interface ParsedTable {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

function detectDelimiter(text: string) {
  const firstLine = text.replace(/^﻿/, "").split(/\r?\n/, 1)[0] || "";
  const scores = [",", "\t", ";"].map((delimiter) => {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i += 1) {
      const ch = firstLine[i];
      if (ch === '"') {
        if (inQuotes && firstLine[i + 1] === '"') i += 1;
        else inQuotes = !inQuotes;
      } else if (!inQuotes && ch === delimiter) count += 1;
    }
    return { delimiter, count };
  });
  scores.sort((a, b) => b.count - a.count);
  return scores[0].count > 0 ? scores[0].delimiter : ",";
}

export function parseDelimited(text: string): ParsedTable {
  const source = String(text ?? "").replace(/^﻿/, "");
  if (!source.trim()) throw new Error("ไฟล์ว่างเปล่า");
  const delimiter = detectDelimiter(source);
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const pushRow = () => {
    row.push(field);
    if (row.some((v) => v.trim() !== "")) records.push(row);
    row = [];
    field = "";
  };
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"') {
      if (inQuotes && source[i + 1] === '"') { field += '"'; i += 1; }
      else inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      row.push(field);
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      pushRow();
    } else field += ch;
  }
  if (field !== "" || row.length > 0) pushRow();
  if (inQuotes) throw new Error("พบเครื่องหมายคำพูดใน CSV ที่ปิดไม่ครบ");
  if (records.length < 2) throw new Error("ไม่พบแถวข้อมูลในไฟล์");
  const headers = records[0].map((h, i) => String(h).trim() || `Column ${i + 1}`);
  const rows = records.slice(1).map((record) => {
    const values = record.slice(0, headers.length);
    while (values.length < headers.length) values.push("");
    return values;
  });
  return { headers, rows, delimiter };
}
