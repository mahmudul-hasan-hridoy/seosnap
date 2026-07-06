import { writeFile } from "node:fs/promises";
import type { AuditReport, Issue } from "../types/index.js";

function severityEmoji(count: number, kind: "errors" | "warnings"): string {
  if (count === 0) return "✅";
  return kind === "errors" ? "🔴" : "🟡";
}

function issueLines(issue: Issue): string[] {
  const emoji = issue.severity === "error" ? "🔴" : issue.severity === "warning" ? "🟡" : "🔵";
  const lines = [`- ${emoji} **[${issue.category}]** ${issue.message}`];
  if (issue.fix) lines.push(`  - *Fix:* ${issue.fix}`);
  return lines;
}

export function renderMarkdownReport(report: AuditReport): string {
  const lines: string[] = [];
  lines.push(`# seosnap audit: ${report.baseUrl}`);
  lines.push("");
  lines.push(`Crawled **${report.pagesCrawled}** page(s) in ${(report.durationMs / 1000).toFixed(1)}s.`);
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|---|---|");
  lines.push(`| ${severityEmoji(report.summary.errors, "errors")} Errors | ${report.summary.errors} |`);
  lines.push(`| ${severityEmoji(report.summary.warnings, "warnings")} Warnings | ${report.summary.warnings} |`);
  lines.push(`| Info | ${report.summary.infos} |`);
  lines.push(`| Broken links | ${report.brokenLinks.length} |`);
  lines.push(`| Duplicate titles | ${report.duplicateTitles.length} |`);
  lines.push(`| Duplicate meta descriptions | ${report.duplicateMetaDescriptions.length} |`);
  lines.push(
    `| Avg. Lighthouse Performance | ${report.summary.avgPerformanceScore != null ? report.summary.avgPerformanceScore + "/100" : "n/a"} |`
  );
  lines.push(`| Avg. Lighthouse SEO | ${report.summary.avgSeoScore != null ? report.summary.avgSeoScore + "/100" : "n/a"} |`);
  lines.push(`| Agent readiness | ${report.agentReadiness.score}/100 |`);
  lines.push("");

  lines.push("## By category");
  lines.push("");
  lines.push("| Category | Errors | Warnings | Info |");
  lines.push("|---|---|---|---|");
  for (const [category, counts] of Object.entries(report.summary.byCategory)) {
    lines.push(`| ${category} | ${counts.errors} | ${counts.warnings} | ${counts.infos} |`);
  }
  lines.push("");

  lines.push("## Technical SEO");
  lines.push("");
  lines.push(`- HTTPS: ${report.technical.https ? "✅" : "❌"}`);
  lines.push(
    `- robots.txt: ${report.technical.robotsTxt.found ? `found (\`${report.technical.robotsTxt.url}\`)` : "not found"}`
  );
  lines.push(
    `- sitemap.xml: ${report.technical.sitemap.found ? `found, ${report.technical.sitemap.urlCount} URLs` : "not found"}`
  );
  lines.push(`- llms.txt: ${report.technical.llmsTxt.found ? "found" : "not found"}`);
  lines.push("");

  lines.push("## AI crawler access");
  lines.push("");
  lines.push("| Agent | Allowed |");
  lines.push("|---|---|");
  for (const rule of report.technical.aiCrawlers) {
    lines.push(`| ${rule.agent} | ${rule.allowed === null ? "unknown" : rule.allowed ? "✅" : "❌"} |`);
  }
  lines.push("");

  if (report.siteIssues.length > 0) {
    lines.push("## Site-wide issues");
    lines.push("");
    for (const issue of report.siteIssues) {
      lines.push(...issueLines(issue));
    }
    lines.push("");
  }

  const errorPages = report.pages.filter((p) => p.issues.some((i) => i.severity === "error"));
  if (errorPages.length > 0) {
    lines.push("## Pages with errors");
    lines.push("");
    for (const page of errorPages) {
      lines.push(`### ${page.url}`);
      lines.push("");
      for (const issue of page.issues.filter((i) => i.severity === "error")) {
        lines.push(...issueLines(issue));
      }
      lines.push("");
    }
  }

  if (report.brokenLinks.length > 0) {
    lines.push("## Broken links");
    lines.push("");
    lines.push("| URL | Status | Found on |");
    lines.push("|---|---|---|");
    for (const link of report.brokenLinks.slice(0, 50)) {
      const status = link.error ?? String(link.statusCode);
      const foundOn = link.foundOnPages.slice(0, 2).join(", ");
      lines.push(`| ${link.url} | ${status} | ${foundOn} |`);
    }
    if (report.brokenLinks.length > 50) {
      lines.push("");
      lines.push(`_...and ${report.brokenLinks.length - 50} more._`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export async function writeMarkdownReport(report: AuditReport, outPath: string): Promise<void> {
  await writeFile(outPath, renderMarkdownReport(report), "utf-8");
}
