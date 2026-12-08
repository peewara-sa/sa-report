import { useState } from "react";
import { Clock, Columns3, FileDown, FileImage, FileText, FolderOpen, Printer, RotateCcw, Sheet } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { exportPdf, exportPng } from "@/lib/exportReport";
import { ColumnSettingsDialog } from "@/features/columns/ColumnSettingsDialog";
import { exportSummary } from "@/lib/summaryExport";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber, shortName } from "@/lib/format";
import type { ReportStore } from "@/lib/store";
import type { TabKey } from "./nav";
import { NAV } from "./nav";

export function Header({ store, tab, onToast, mainRef }: { store: ReportStore; tab: TabKey; onToast: (m: string) => void; mainRef: React.RefObject<HTMLElement | null> }) {
  const { dataset, projects, projectFilter, setProjectFilter, reset, analysis } = store;
  const projectLabel = projects.length > 1 ? (projectFilter === "all" ? "ทุกโปรเจค" : projects.find((p) => p.id === projectFilter)?.name || projectFilter) : null;
  const meta = NAV.find((n) => n.key === tab)!;
  const Icon = meta.icon;
  const [colsOpen, setColsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function savePng() {
    if (!mainRef.current) return;
    setExportOpen(false); setBusy(true);
    try { await exportPng(mainRef.current, `requirement-report-${tab}`); onToast("บันทึกรูปภาพแล้ว"); }
    catch { onToast("บันทึกรูปภาพไม่สำเร็จ ลองใช้ PDF แทน"); }
    finally { setBusy(false); }
  }
  const customCols = Object.keys(store.overrides).length > 0;
  return (
    <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-3 border-b bg-background/90 px-5 py-3 backdrop-blur md:px-7">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Icon className="size-[18px] text-muted-foreground" aria-hidden />
        <h1 className="truncate text-[15.5px] font-semibold text-strong">{dataset ? meta.label : "ตรวจสอบความถูกต้องของ User Story และ Business Requirement"}</h1>
        {dataset && (
          <span className="hidden items-center gap-1.5 lg:flex">
            <Tag icon={<FileText className="size-3.5" />} title="ไฟล์ที่วิเคราะห์">{dataset.fileName}</Tag>
            <Tag icon={<Clock className="size-3.5" />} title="เวลาที่วิเคราะห์">
              วิเคราะห์เมื่อ {new Date(dataset.loadedAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}
            </Tag>
          </span>
        )}
      </div>
      {dataset && (
        <div className="flex items-center gap-2">
          {projects.length > 0 && (
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger className="w-auto max-w-72 min-w-44" aria-label="เลือกโปรเจคที่จะแสดงรายงาน">
                <FolderOpen className="size-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">ทุกโปรเจค ({formatNumber(projects.length)})</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id} title={p.id !== p.name ? `${p.name} (${p.id})` : p.name}>
                    {shortName(p.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="icon" onClick={() => setColsOpen(true)} className="relative"
            title={customCols ? "ตั้งค่าคอลัมน์ (มีการแก้ไขจากค่าอัตโนมัติ)" : "ตั้งค่าคอลัมน์"} aria-label="ตั้งค่าคอลัมน์">
            <Columns3 />
            {customCols && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary ring-2 ring-background" aria-hidden />}
          </Button>
          <ColumnSettingsDialog store={store} open={colsOpen} onOpenChange={setColsOpen} onToast={onToast} />
          <Popover open={exportOpen} onOpenChange={setExportOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" title="Export รายงาน (PNG / PDF / CSV)" aria-label="Export รายงาน" disabled={busy}>
                <FileDown />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-1.5">
              <div className="px-2.5 pt-1.5 pb-1 text-[12px] text-subtle">Export หน้า "{meta.label}"</div>
              <MenuItem icon={<FileImage />} title="รูปภาพ (PNG)" sub="แปะลง Confluence / แชตได้เลย" onClick={savePng} />
              <MenuItem icon={<Printer />} title="PDF" sub='เปิดหน้าพิมพ์ แล้วเลือก "Save as PDF"' onClick={() => { setExportOpen(false); setTimeout(exportPdf, 50); }} />
              {analysis && (
                <MenuItem icon={<Sheet />} title="สรุปข้อมูล (CSV)" sub="ตัวเลขสรุปทุกหัวข้อ เปิดใน Excel ได้"
                  onClick={() => { setExportOpen(false); exportSummary(analysis, dataset.fileName, projectLabel); onToast("ดาวน์โหลดไฟล์สรุปแล้ว"); }} />
              )}
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" onClick={reset} title="ล้างข้อมูลทั้งหมดและเริ่มใหม่" aria-label="ล้างข้อมูลทั้งหมดและเริ่มใหม่">
            <RotateCcw />
          </Button>
        </div>
      )}
    </header>
  );
}

function Tag({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <span title={title} className="inline-flex h-6 max-w-64 items-center gap-1 truncate rounded-full border px-2.5 text-[12px] text-muted-foreground">
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

function MenuItem({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-hover [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
      {icon}
      <span className="flex flex-col"><span className="text-[13.5px] font-medium text-strong">{title}</span><span className="text-[12px] text-subtle">{sub}</span></span>
    </button>
  );
}
