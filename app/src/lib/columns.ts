// หาคอลัมน์จากหัวตาราง Jira export อัตโนมัติ — ยกมาจาก detectColumns() เวอร์ชันเดิม
export function normalizeHeader(value: unknown) {
  return String(value ?? "").replace(/^﻿/, "").trim().toLocaleLowerCase("en-US").replace(/[\s_-]+/g, " ");
}
export const normalizeKey = (value: unknown) => String(value ?? "").trim().toLocaleUpperCase("en-US");

type Test = string | ((h: string) => boolean);

function findColumn(headers: string[], tests: Test[]) {
  const normalized = headers.map(normalizeHeader);
  for (const test of tests) {
    const index = normalized.findIndex((v) => (typeof test === "string" ? v === test : test(v)));
    if (index >= 0) return index;
  }
  return -1;
}
function findColumns(headers: string[], test: (h: string) => boolean) {
  return headers.map((h, index) => ({ h: normalizeHeader(h), index })).filter(({ h }) => test(h)).map(({ index }) => index);
}

export interface DetectedColumns {
  key: number; status: number; summary: number; created: number; resolved: number; type: number;
  assignee: number; priority: number; acceptanceCriteria: number; storyPoints: number; resolution: number;
  epicLink: number; projectKey: number; projectName: number;
  sprint: number[]; fixVersion: number[]; requirement: number[]; allRequirement: number[]; changeLink: number[];
  changedItems: number;
  epicName: number;
  originalEstimate: number;
}

export function detectColumns(headers: string[]): DetectedColumns {
  const requirement = findColumns(headers, (h) =>
    h === "requirement" || h === "business requirement" || /^(br|requirement) (key|id)$/.test(h) || (h.includes("requirement") && h.includes("link")));
  const inward = requirement.filter((i) => normalizeHeader(headers[i]).includes("inward"));
  return {
    key: findColumn(headers, ["issue key", "issuekey", "key", (h) => /^(user story|story|business requirement|br) (key|id)$/.test(h)]),
    status: findColumn(headers, ["status", "issue status", "state", (h) => h.endsWith(" status") && !h.includes("test")]),
    summary: findColumn(headers, ["summary", "title", "description", (h) => h.includes("summary")]),
    created: findColumn(headers, ["created", "created date", "date created", (h) => h.includes("created") && !h.includes("updated")]),
    resolved: findColumn(headers, ["resolved", "resolution date", "resolved date", "date resolved", "resolutiondate", (h) => h.startsWith("resolved") && !h.includes(" by")]),
    type: findColumn(headers, ["issue type", "issuetype", "type"]),
    assignee: findColumn(headers, ["assignee"]),
    priority: findColumn(headers, ["priority"]),
    acceptanceCriteria: findColumn(headers, ["custom field (acceptance criteria)", (h) => h.includes("acceptance criteria")]),
    storyPoints: findColumn(headers, ["custom field (story points)", (h) => h.includes("story points")]),
    resolution: findColumn(headers, ["resolution", "issue resolution"]),
    epicLink: findColumn(headers, ["custom field (epic link)", "epic link", (h) => h.endsWith("epic link")]),
    projectKey: findColumn(headers, ["project key"]),
    projectName: findColumn(headers, ["project name", "project"]),
    sprint: findColumns(headers, (h) => h === "sprint" || h === "custom field (sprint)" || /^sprint \d+$/.test(h)),
    fixVersion: findColumns(headers, (h) => ["fix version/s", "fix version", "fix versions"].includes(h)),
    requirement: inward.length ? inward : requirement,
    allRequirement: requirement,
    changeLink: findColumns(headers, (h) => /issue link \(change( request)?\)$/.test(h) || h === "change request"),
    changedItems: findColumn(headers, ["custom field (changed item(s))", (h) => h.includes("changed item")]),
    epicName: findColumn(headers, ["custom field (epic name)", "epic name", (h) => h.endsWith("epic name")]),
    // Original Estimate ของ Story เอง ถ้าไม่มีใช้ Σ (รวม Sub-task) · หน่วยวินาทีตาม Jira export
    originalEstimate: findColumn(headers, ["original estimate", "σ original estimate", (h) => h.endsWith("original estimate")]),
  };
}

export type IssueRole = "story" | "br" | "other";
export function issueTypeRole(value: unknown): IssueRole {
  const type = normalizeHeader(value);
  if (type === "story" || type === "user story") return "story";
  if (type === "business requirement" || type === "requirement") return "br";
  return "other";
}

// คอลัมน์สำคัญที่ยังหาไม่เจอ (แสดงเตือนหลังอ่านไฟล์)
export function missingColumns(d: DetectedColumns) {
  const missing: string[] = [];
  if (d.type < 0) missing.push("Issue Type");
  if (d.key < 0) missing.push("Issue key");
  if (d.status < 0) missing.push("Status");
  if (d.resolved < 0) missing.push("Resolved");
  if (!d.sprint.length) missing.push("Sprint");
  return missing;
}

// หัวคอลัมน์ซ้ำ (เช่น Sprint หลายคอลัมน์) ใส่เลขกำกับ "(1)", "(2)" — เหมือน headerLabels() เดิม
export function headerLabels(headers: string[]) {
  const totals = new Map<string, number>();
  const seen = new Map<string, number>();
  headers.forEach((h) => { const k = normalizeHeader(h); totals.set(k, (totals.get(k) || 0) + 1); });
  return headers.map((h) => {
    const k = normalizeHeader(h);
    const next = (seen.get(k) || 0) + 1;
    seen.set(k, next);
    return (totals.get(k) || 0) > 1 ? `${h} (${next})` : h;
  });
}

// คอลัมน์ที่เป็นตัวเลือกของ Change Request: ที่ตรวจเจอ + Issue link อื่น ๆ ที่มีคำว่า change
export function changeLinkCandidates(headers: string[], detected: number[]) {
  const extra = headers.map((h, i) => ({ h: normalizeHeader(h), i }))
    .filter(({ h }) => h.includes("change") && (h.includes("link") || h.includes("request")) && !h.startsWith("custom field (change request "))
    .map(({ i }) => i);
  return [...new Set([...detected, ...extra])].sort((a, b) => a - b);
}
