import { useState } from "react";
import { Clock, Columns3, Download, FileText, FolderOpen, Printer, RotateCcw } from "lucide-react";
import { ColumnSettingsDialog } from "@/features/columns/ColumnSettingsDialog";
import { exportSummary } from "@/lib/summaryExport";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber, shortName } from "@/lib/format";
import type { ReportStore } from "@/lib/store";
import type { TabKey } from "./nav";
import { NAV } from "./nav";

export function Header({ store, tab, onToast }: { store: ReportStore; tab: TabKey; onToast: (m: string) => void }) {
  const { dataset, projects, projectFilter, setProjectFilter, reset, analysis } = store;
  const projectLabel = projects.length > 1 ? (projectFilter === "all" ? "ทุกโปรเจค" : projects.find((p) => p.id === projectFilter)?.name || projectFilter) : null;
  const meta = NAV.find((n) => n.key === tab)!;
  const Icon = meta.icon;
  const [colsOpen, setColsOpen] = useState(false);
  const customCols = Object.keys(store.overrides).length > 0;
  return (
    <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-3 border-b bg-background/90 px-5 py-3 backdrop-blur md:px-7">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Icon className="size-[18px] text-muted-foreground" aria-hidden />
        <h1 className="truncate text-[15.5px] font-semibold text-strong">{dataset ? meta.label : "ระบบตรวจสอบความสมบูรณ์และ Mapping"}</h1>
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
          {analysis && (
            <Button variant="outline" size="icon" title="ดาวน์โหลดสรุป CSV" aria-label="ดาวน์โหลดสรุป CSV"
              onClick={() => { exportSummary(analysis, dataset.fileName, projectLabel); onToast("ดาวน์โหลดไฟล์สรุปแล้ว"); }}>
              <Download />
            </Button>
          )}
          <Button variant="outline" size="icon" onClick={() => setColsOpen(true)} className="relative"
            title={customCols ? "ตั้งค่าคอลัมน์ (มีการแก้ไขจากค่าอัตโนมัติ)" : "ตั้งค่าคอลัมน์"} aria-label="ตั้งค่าคอลัมน์">
            <Columns3 />
            {customCols && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary ring-2 ring-background" aria-hidden />}
          </Button>
          <ColumnSettingsDialog store={store} open={colsOpen} onOpenChange={setColsOpen} onToast={onToast} />
          <Button variant="outline" size="icon" onClick={() => window.print()} title="พิมพ์ / บันทึก PDF" aria-label="พิมพ์ / บันทึก PDF">
            <Printer />
          </Button>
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
