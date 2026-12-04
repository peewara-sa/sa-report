import { ArrowDown, ArrowUp } from "lucide-react";
import type { SortState } from "@/lib/sort";
import { cn } from "@/lib/utils";

// หัวคอลัมน์ที่คลิกเพื่อเรียงได้ · ลูกศรจาง ๆ ตอนชี้ · ลูกศรเข้มเมื่อกำลังเรียงคอลัมน์นี้
export function SortTh({ k, sort, className, align = "left", children }: {
  k: string; sort: SortState; className?: string; align?: "left" | "right"; children: React.ReactNode;
}) {
  const active = sort.sortKey === k;
  const Icon = active && sort.dir === "desc" ? ArrowDown : ArrowUp;
  const next = !active ? "น้อยไปมาก" : sort.dir === "asc" ? "มากไปน้อย" : "ลำดับเดิม";
  return (
    <th className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => sort.toggle(k)} title={`เรียงตาม ${typeof children === "string" ? children : ""} (${next})`}
        className={cn("group -mx-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-inherit hover:bg-hover hover:text-strong",
          align === "right" && "flex-row-reverse", active && "text-strong")}>
        <span className="text-left">{children}</span>
        <Icon className={cn("size-3.5 shrink-0 transition-opacity", active ? "opacity-100" : "opacity-0 group-hover:opacity-50 group-focus-visible:opacity-50")} aria-hidden />
      </button>
    </th>
  );
}
