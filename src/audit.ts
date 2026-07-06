import { crawlSite } from "./crawler/crawl.js";
import { crawlFromSitemap } from "./crawler/crawlFromSitemap.js";
import { analyzeTechnical } from "./analyzers/technical.js";
import { analyzeSiteSecurity } from "./analyzers/security.js";
import { computeAgentReadiness } from "./analyzers/agentReadiness.js";
import { findBrokenLinks } from "./analyzers/links.js";
import { findDuplicateTitles, findDuplicateMetaDescriptions } from "./analyzers/duplicates.js";
import type { AuditReport, CrawlOptions, IssueCategory } from "./types/index.js";

export async function runAudit(
  options: CrawlOptions,
  onProgress?: (visited: number, total: number, currentUrl: string) => void
): Promise<AuditReport> {
  const startedAt = new Date();
  const crawl = options.mode === "sitemap" ? crawlFromSitemap : crawlSite;

  const [pages, technical, siteSecurity] = await Promise.all([
    crawl(options, onProgress),
    analyzeTechnical(options.baseUrl, options.userAgent, options.timeoutMs, options.maxRetries, options.signal),
    options.checks.security
      ? analyzeSiteSecurity(options.baseUrl, options.userAgent, options.timeoutMs, options.signal)
      : Promise.resolve({ exposedPaths: [], issues: [] }),
  ]);

  const brokenLinks = options.signal?.aborted
    ? []
    : await findBrokenLinks(
        pages,
        options.userAgent,
        options.timeoutMs,
        options.concurrency,
        options.includeExternalLinkCheck,
        options.signal
      );

  const duplicateTitles = findDuplicateTitles(pages);
  const duplicateMetaDescriptions = findDuplicateMetaDescriptions(pages);

  const agentReadiness = computeAgentReadiness(
    technical,
    pages.map((p) => p.onPage)
  );

  const finishedAt = new Date();

  const byCategory: AuditReport["summary"]["byCategory"] = {
    seo: { errors: 0, warnings: 0, infos: 0 },
    performance: { errors: 0, warnings: 0, infos: 0 },
    security: { errors: 0, warnings: 0, infos: 0 },
    "agent-readiness": { errors: 0, warnings: 0, infos: 0 },
  };

  let errors = 0;
  let warnings = 0;
  let infos = 0;
  let pagesFailed = 0;

  const tally = (severity: "error" | "warning" | "info", category: IssueCategory) => {
    if (severity === "error") {
      errors++;
      byCategory[category].errors++;
    } else if (severity === "warning") {
      warnings++;
      byCategory[category].warnings++;
    } else {
      infos++;
      byCategory[category].infos++;
    }
  };

  for (const page of pages) {
    if (page.fetchError || (page.statusCode && page.statusCode >= 400)) pagesFailed++;
    for (const issue of page.issues) {
      tally(issue.severity, issue.category);
    }
  }
  for (const issue of siteSecurity.issues) {
    tally(issue.severity, issue.category);
  }
  if (brokenLinks.length > 0) {
    errors += brokenLinks.length;
    byCategory.seo.errors += brokenLinks.length;
  }
  if (duplicateTitles.length > 0) {
    warnings += duplicateTitles.length;
    byCategory.seo.warnings += duplicateTitles.length;
  }
  if (duplicateMetaDescriptions.length > 0) {
    warnings += duplicateMetaDescriptions.length;
    byCategory.seo.warnings += duplicateMetaDescriptions.length;
  }

  const perfScores = pages.map((p) => p.performance?.performanceScore).filter((s): s is number => s != null);
  const seoScores = pages.map((p) => p.performance?.seoScore).filter((s): s is number => s != null);

  const report: AuditReport = {
    baseUrl: options.baseUrl,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    pagesCrawled: pages.length,
    pagesFailed,
    maxDepth: options.maxDepth,
    pageLimit: options.maxPages,
    technical,
    security: { exposedPaths: siteSecurity.exposedPaths, tlsValid: technical.https ? true : null },
    agentReadiness,
    pages,
    siteIssues: siteSecurity.issues,
    brokenLinks,
    duplicateTitles,
    duplicateMetaDescriptions,
    summary: {
      totalIssues: errors + warnings + infos,
      errors,
      warnings,
      infos,
      byCategory,
      avgPerformanceScore: perfScores.length ? Math.round(perfScores.reduce((a, b) => a + b, 0) / perfScores.length) : null,
      avgSeoScore: seoScores.length ? Math.round(seoScores.reduce((a, b) => a + b, 0) / seoScores.length) : null,
    },
  };

  return report;
}
