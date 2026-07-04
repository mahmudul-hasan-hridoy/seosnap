import { fetchPage } from "../utils/http.js";
import { analyzeOnPage } from "../analyzers/onPage.js";
import { analyzePerformance } from "../analyzers/performance.js";
import type { CrawlOptions, Issue, PageResult, Robots } from "../types/index.js";

/**
 * Fetches one URL, runs on-page analysis, optionally runs a Lighthouse pass,
 * and returns a fully-populated PageResult. Shared by both crawl modes
 * (link-following BFS and sitemap-driven) so their behavior never diverges.
 */
export async function auditOnePage(
  url: string,
  depth: number,
  options: CrawlOptions,
  robotsRules: Robots | null
): Promise<PageResult> {
  const issues: Issue[] = [];

  if (
    robotsRules &&
    robotsRules.isAllowed(url, options.userAgent) === false &&
    robotsRules.isAllowed(url, "*") === false
  ) {
    issues.push({
      code: "blocked-by-robots",
      severity: "info",
      message: "URL is disallowed by robots.txt; skipped content analysis.",
    });
    return {
      url,
      statusCode: null,
      redirectedTo: null,
      contentType: null,
      fetchError: null,
      depth,
      onPage: null,
      links: [],
      issues,
      performance: null,
      loadTimeMs: null,
    };
  }

  const fetchRes = await fetchPage(url, options.userAgent, {
    timeoutMs: options.timeoutMs,
    maxRetries: options.maxRetries,
    signal: options.signal,
  });

  if (fetchRes.error) {
    issues.push({
      code: "fetch-failed",
      severity: "error",
      message: `Failed to fetch page: ${fetchRes.error}`,
    });
  } else if (fetchRes.statusCode && fetchRes.statusCode >= 400) {
    issues.push({
      code: "bad-status-code",
      severity: "error",
      message: `Page returned HTTP ${fetchRes.statusCode}.`,
    });
  }

  let onPage: PageResult["onPage"] = null;
  let links: PageResult["links"] = [];

  if (fetchRes.body && fetchRes.contentType?.includes("text/html")) {
    const analyzed = analyzeOnPage(fetchRes.body, url);
    onPage = analyzed.onPage;
    links = analyzed.links;
    issues.push(...analyzed.issues);
  }

  let performance: PageResult["performance"] = null;
  if (options.runLighthouse && fetchRes.ok && !options.signal?.aborted) {
    performance = await analyzePerformance(url);
    if (performance.performanceScore !== null && performance.performanceScore < 50) {
      issues.push({
        code: "low-performance-score",
        severity: "warning",
        message: `Lighthouse performance score is ${performance.performanceScore}/100.`,
      });
    }
    if (performance.lcpMs !== null && performance.lcpMs > 2500) {
      issues.push({
        code: "poor-lcp",
        severity: "warning",
        message: `Largest Contentful Paint is ${(performance.lcpMs / 1000).toFixed(2)}s (target < 2.5s).`,
      });
    }
    if (performance.clsScore !== null && performance.clsScore > 0.1) {
      issues.push({
        code: "poor-cls",
        severity: "warning",
        message: `Cumulative Layout Shift is ${performance.clsScore.toFixed(3)} (target < 0.1).`,
      });
    }
  }

  return {
    url,
    statusCode: fetchRes.statusCode,
    redirectedTo: fetchRes.redirectedTo,
    contentType: fetchRes.contentType,
    fetchError: fetchRes.error,
    depth,
    onPage,
    links,
    issues,
    performance,
    loadTimeMs: fetchRes.loadTimeMs,
  };
}
