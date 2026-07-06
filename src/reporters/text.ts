import type { AuditReport } from "../types/index.js";

/**
 * Plain-text report: no ANSI color, no box-drawing tables — safe to pipe,
 * grep, or paste anywhere a terminal renderer isn't available.
 */
export function renderTextReport(report: AuditReport): string {
  const lines: string[] = [];
  lines.push(`SEOSNAP AUDIT: ${report.baseUrl}`);
  lines.push(`Crawled ${report.pagesCrawled} page(s) in ${(report.durationMs / 1000).toFixed(1)}s`);
  lines.push("");

  lines.push("SUMMARY");
  lines.push(`  Errors: ${report.summary.errors}`);
  lines.push(`  Warnings: ${report.summary.warnings}`);
  lines.push(`  Info: ${report.summary.infos}`);
  lines.push(`  Broken links: ${report.brokenLinks.length}`);
  lines.push(`  Duplicate titles: ${report.duplicateTitles.length}`);
  lines.push(`  Duplicate meta descriptions: ${report.duplicateMetaDescriptions.length}`);
  lines.push(`  Avg. performance score: ${report.summary.avgPerformanceScore ?? "n/a"}`);
  lines.push(`  Avg. SEO score: ${report.summary.avgSeoScore ?? "n/a"}`);
  lines.push(`  Agent readiness score: ${report.agentReadiness.score}/100`);
  lines.push("");

  lines.push("BY CATEGORY");
  for (const [category, counts] of Object.entries(report.summary.byCategory)) {
    lines.push(`  ${category}: ${counts.errors} error(s), ${counts.warnings} warning(s), ${counts.infos} info`);
  }
  lines.push("");

  lines.push("TECHNICAL");
  lines.push(`  HTTPS: ${report.technical.https ? "yes" : "no"}`);
  lines.push(`  robots.txt: ${report.technical.robotsTxt.found ? "found" : "not found"}`);
  lines.push(`  sitemap.xml: ${report.technical.sitemap.found ? `found, ${report.technical.sitemap.urlCount} URLs` : "not found"}`);
  lines.push(`  llms.txt: ${report.technical.llmsTxt.found ? "found" : "not found"}`);
  lines.push("");

  lines.push("AI CRAWLER ACCESS");
  for (const rule of report.technical.aiCrawlers) {
    lines.push(`  ${rule.agent}: ${rule.allowed === null ? "unknown" : rule.allowed ? "allowed" : "blocked"}`);
  }
  lines.push("");

  if (report.siteIssues.length > 0) {
    lines.push("SITE-WIDE ISSUES");
    for (const issue of report.siteIssues) {
      lines.push(`  [${issue.severity.toUpperCase()}] (${issue.category}) ${issue.message}`);
      if (issue.fix) lines.push(`    Fix: ${issue.fix}`);
    }
    lines.push("");
  }

  if (report.brokenLinks.length > 0) {
    lines.push("BROKEN LINKS");
    for (const link of report.brokenLinks) {
      lines.push(`  ${link.url} -- ${link.error ?? link.statusCode}`);
      lines.push(`    Found on: ${link.foundOnPages.slice(0, 3).join(", ")}`);
    }
    lines.push("");
  }

  lines.push("PAGES");
  for (const page of report.pages) {
    lines.push(`\n${page.url}`);
    lines.push(`  Status: ${page.statusCode ?? "no response"}`);
    if (page.issues.length === 0) {
      lines.push("  No issues found.");
      continue;
    }
    for (const issue of page.issues) {
      lines.push(`  [${issue.severity.toUpperCase()}] (${issue.category}) ${issue.message}`);
      if (issue.fix) lines.push(`    Fix: ${issue.fix}`);
    }
  }

  return lines.join("\n");
}
