import { cn } from "@/lib/utils";

export const JIRA_BROWSE_BASE_URL = "https://jira.rvconnex.com:8443/browse/";

export function JiraKey({ id, className }: { id: string; className?: string }) {
  return (
    <a href={`${JIRA_BROWSE_BASE_URL}${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer"
      className={cn("font-semibold whitespace-nowrap text-[var(--link,var(--accent))] hover:underline", className)}>
      {id}
    </a>
  );
}
