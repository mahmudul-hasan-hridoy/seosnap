import type { AuditReport, Issue } from "../types/index.js";

/**
 * Compact, AI-agent-optimized report. Goals, in priority order:
 *  1. Every issue includes its fix — an agent consuming this should be able
 *     to act without a follow-up request.
 *  2. No decorative padding, no repeated keys, no prose transitions.
 *  3. Line-oriented rather than nested, so a model can process it
 *     incrementally without holding a full parse tree in context.
 *
 * Format: a short YAML-like header block, then one line per issue as
 *   severity|category|code|url|message|fix
 * which is both easy for a model to parse and ~40% smaller than the
 * equivalent XML representation (no closing tags, no attribute quoting).
 */
export function renderLlmReport(report: AuditReport): string {
  const lines: string[] = [];

  lines.push(`site: ${report.baseUrl}`);
  lines.push(`pages: ${report.pagesCrawled}`);
  lines.push(`duration_s: ${(report.durationMs / 1000).toFixed(1)}`);
  lines.push(`errors: ${report.summary.errors}`);
  lines.push(`warnings: ${report.summary.warnings}`);
  lines.push(`info: ${report.summary.infos}`);
  lines.push(`broken_links: ${report.brokenLinks.length}`);
  lines.push(`agent_readiness_score: ${report.agentReadiness.score}/100`);
  lines.push(`perf_score: ${report.summary.avgPerformanceScore ?? "n/a"}`);
  lines.push(`seo_score: ${report.summary.avgSeoScore ?? "n/a"}`);
  lines.push(
    `ai_crawlers_allowed: ${report.agentReadiness.aiCrawlersAllowedCount}/${report.agentReadiness.aiCrawlersTotalCount}`
  );
  lines.push(`llms_txt: ${report.technical.llmsTxt.found ? "yes" : "no"}`);
  lines.push("");
  lines.push("# format: severity|category|code|url|message|fix");

  const emit = (issue: Issue, url: string) => {
    const parts = [issue.severity, issue.category, issue.code, url, compact(issue.message), compact(issue.fix ?? "")];
    lines.push(parts.join("|"));
  };

  for (const issue of report.siteIssues) {
    emit(issue, report.baseUrl);
  }
  for (const page of report.pages) {
    for (const issue of page.issues) {
      emit(issue, page.url);
    }
  }
  for (const link of report.brokenLinks) {
    lines.push(
      [
        "error",
        "seo",
        "broken-link",
        link.url,
        compact(`Broken link, status ${link.error ?? link.statusCode}`),
        compact(`Fix or remove links to this URL from: ${link.foundOnPages.slice(0, 3).join(", ")}`),
      ].join("|")
    );
  }
  for (const group of report.duplicateTitles) {
    lines.push(
      [
        "warning",
        "seo",
        "duplicate-title",
        group.urls[0],
        compact(`Title duplicated across ${group.urls.length} pages: "${group.value}"`),
        compact("Write a unique title for each page."),
      ].join("|")
    );
  }

  return lines.join("\n");
}

/** Strips newlines/pipes so every issue stays exactly one line and the `|` delimiter never collides with content. */
function compact(text: string): string {
  return text.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
}
