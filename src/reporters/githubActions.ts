import type { AuditReport } from "../types/index.js";

/**
 * Emits GitHub Actions workflow commands (`::error::`, `::warning::`) so
 * issues surface directly in the Actions log and PR checks UI, without
 * needing a separate action or third-party reporter.
 * https://docs.github.com/en/actions/using-workflows/workflow-commands-for-github-actions
 */
export function printGithubActionsAnnotations(report: AuditReport): void {
  for (const issue of report.siteIssues) {
    if (issue.severity === "info") continue;
    const command = issue.severity === "error" ? "error" : "warning";
    const title = encodeAnnotationText(issue.code);
    const suffix = issue.fix ? ` Fix: ${issue.fix}` : "";
    const message = encodeAnnotationText(`${report.baseUrl}: ${issue.message}${suffix}`);
    console.log(`::${command} title=${title}::${message}`);
  }
  for (const page of report.pages) {
    for (const issue of page.issues) {
      if (issue.severity === "info") continue;
      const command = issue.severity === "error" ? "error" : "warning";
      const title = encodeAnnotationText(issue.code);
      const suffix = issue.fix ? ` Fix: ${issue.fix}` : "";
      const message = encodeAnnotationText(`${page.url}: ${issue.message}${suffix}`);
      console.log(`::${command} title=${title}::${message}`);
    }
  }
  for (const link of report.brokenLinks) {
    const message = encodeAnnotationText(
      `Broken link ${link.url} (${link.error ?? link.statusCode}) found on: ${link.foundOnPages.join(", ")}`
    );
    console.log(`::error title=broken-link::${message}`);
  }
}

function encodeAnnotationText(text: string): string {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

export function isRunningInGithubActions(): boolean {
  return process.env.GITHUB_ACTIONS === "true";
}
