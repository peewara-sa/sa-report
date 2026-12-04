import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { countIssueTypes } from "@/lib/dataset";
import { missingColumns } from "@/lib/columns";
import { formatNumber } from "@/lib/format";
import type { ReportStore } from "@/lib/store";

type Msg = { tone: "error" | "warning"; text: string } | null;

export function UploadCard({ store }: { store: ReportStore }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function importFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) return setMsg({ tone: "error", text: "ไฟล์มีขนาดเกิน 50 MB กรุณาลดขนาดไฟล์ก่อนนำเข้า" });
    try {
      const ds = store.loadText(await file.text(), file.name, file.size);
      const missing = missingColumns(ds.detected);
      const counts = countIssueTypes(ds);
      if (missing.length) setMsg({ tone: "warning", text: `อ่านไฟล์สำเร็จ แต่ตรวจไม่พบคอลัมน์ ${missing.join(", ")}` });
      else if (!counts.story) setMsg({ tone: "warning", text: `ไม่พบ Issue Type เป็น Story ในไฟล์ (พบ ${formatNumber(ds.rows.length)} แถว)` });
      else setMsg(null);
    } catch (error) {
      setMsg({ tone: "error", text: error instanceof Error ? error.message : "ไม่สามารถอ่านไฟล์ได้" });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl rounded-xl border bg-card p-6 md:p-8" aria-labelledby="upload-title">
      <h2 id="upload-title" className="text-[17px] font-semibold text-strong">เลือกแหล่งข้อมูลสำหรับตรวจสอบ</h2>
      <input ref={inputRef} type="file" className="sr-only" id="reportFile" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={(e) => importFile(e.target.files?.[0])} />
      <label
        htmlFor="reportFile"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); importFile(e.dataTransfer.files?.[0]); }}
        className={cn(
          "mt-5 flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-12 text-center transition outline-none hover:border-primary/60 hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/40",
          drag && "border-primary bg-brand-soft",
        )}
      >
        <span className="grid size-11 place-items-center rounded-full bg-brand-soft text-primary"><FileUp className="size-5" /></span>
        <span className="font-semibold text-strong">ไฟล์ User Story Report</span>
        <span className="text-[13px] text-muted-foreground">ลากไฟล์มาวาง หรือคลิกเพื่อเลือก</span>
        <span className="rounded border px-2 text-[11.5px] text-subtle">CSV / TSV</span>
      </label>
      <div className="mt-4 rounded-md bg-surface px-4 py-3 text-[13px] text-muted-foreground">
        <strong className="text-strong">วิธีดึงข้อมูลจาก Jira เพื่อใช้กับ Report นี้</strong>
        <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-5 marker:text-subtle">
          <li>กรองเฉพาะโครงการที่ต้องการใช้งาน</li>
          <li>เลือก Issue Type: <span className="text-strong">User Story, Business Requirement, Epic, Change Request</span></li>
          <li>Export เป็น <span className="text-strong">CSV (All fields)</span></li>
        </ol>
        <p className="mt-2 text-[12px] text-subtle">
          ตัวอย่าง JQL{" "}
          <code className="font-mono text-[11.5px] break-words text-muted-foreground">project = "รหัสโครงการ" AND issuetype in (Story, "Business Requirement", Epic, "Change Request") ORDER BY key ASC</code>
        </p>
      </div>
      {msg && (
        <p role="status" className={cn("mt-3 rounded-md px-3 py-2 text-[13px]", msg.tone === "error" ? "bg-[color-mix(in_srgb,var(--red)_10%,transparent)] text-[var(--red-text)]" : "bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] text-strong")}>
          {msg.text}
        </p>
      )}
    </section>
  );
}
