import { crawlSite } from "./crawler/crawl.js";
import { crawlFromSitemap } from "./crawler/crawlFromSitemap.js";
import { analyzeTechnical } from "./analyzers/technical.js";
import { findBrokenLinks } from "./analyzers/links.js";
import { findDuplicateTitles, findDuplicateMetaDescriptions } from "./analyzers/duplicates.js";
import type { AuditReport, CrawlOptions } from "./types/index.js";

export async function runAudit(
  options: CrawlOptions,
  onProgress?: (visited: number, total: number, currentUrl: string) => void
): Promise<AuditReport> {
  const startedAt = new Date();
  const crawl = options.mode === "sitemap" ? crawlFromSitemap : crawlSite;

  const [pages, technical] = await Promise.all([
    crawl(options, onProgress),
    analyzeTechnical(options.baseUrl, options.userAgent, options.timeoutMs, options.maxRetries, options.signal),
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

  const finishedAt = new Date();

  let errors = 0;
  let warnings = 0;
  let infos = 0;
  let pagesFailed = 0;
  for (const page of pages) {
    if (page.fetchError || (page.statusCode && page.statusCode >= 400)) pagesFailed++;
    for (const issue of page.issues) {
      if (issue.severity === "error") errors++;
      else if (issue.severity === "warning") warnings++;
      else infos++;
    }
  }
  if (brokenLinks.length > 0) {
    errors += brokenLinks.length;
  }
  if (duplicateTitles.length > 0) warnings += duplicateTitles.length;
  if (duplicateMetaDescriptions.length > 0) warnings += duplicateMetaDescriptions.length;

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
    pages,
    brokenLinks,
    duplicateTitles,
    duplicateMetaDescriptions,
    summary: {
      totalIssues: errors + warnings + infos,
      errors,
      warnings,
      infos,
      avgPerformanceScore: perfScores.length ? Math.round(perfScores.reduce((a, b) => a + b, 0) / perfScores.length) : null,
      avgSeoScore: seoScores.length ? Math.round(seoScores.reduce((a, b) => a + b, 0) / seoScores.length) : null,
    },
  };

  return report;
}
