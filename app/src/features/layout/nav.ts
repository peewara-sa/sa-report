import { LayoutDashboard, ClipboardList, BookOpen, ListEnd, Network, type LucideIcon } from "lucide-react";

export type TabKey = "overview" | "br" | "story" | "sprint" | "trace";
export const NAV: { key: TabKey; label: string; icon: LucideIcon; ready: boolean }[] = [
  { key: "overview", label: "ภาพรวม", icon: LayoutDashboard, ready: true },
  { key: "br", label: "Business Requirement", icon: ClipboardList, ready: true },
  { key: "story", label: "User Story", icon: BookOpen, ready: true },
  { key: "sprint", label: "Sprint Spillover", icon: ListEnd, ready: true },
  { key: "trace", label: "Traceability", icon: Network, ready: false },
];
