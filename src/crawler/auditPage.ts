import { fetchPage } from "../utils/http.js";
import { analyzeOnPage } from "../analyzers/onPage.js";
import { analyzePerformance } from "../analyzers/performance.js";
import { analyzePageSecurity } from "../analyzers/security.js";
import { analyzePageAgentReadiness } from "../analyzers/agentReadiness.js";
import type {
  CrawlOptions,
  Issue,
  PageResult,
  Robots,
} from "../types/index.js";

/**
 * Fetches one URL, runs on-page/security/agent-readiness analysis,
 * optionally runs a Lighthouse pass, and returns a fully-populated
 * PageResult. Shared by both crawl modes (link-following BFS and
 * sitemap-driven) so their behavior never diverges. Each check category
 * can be toggled off via options.checks.
 */
export async function auditOnePage(
  url: string,
  depth: number,
  options: CrawlOptions,
  robotsRules: Robots | null,
): Promise<PageResult> {
  const issues: Issue[] = [];

  if (
    robotsRules &&
    robotsRules.isAllowed(url, options.userAgent) === false &&
    robotsRules.isAllowed(url, "*") === false
  ) {
    issues.push({
      code: "blocked-by-robots",
      category: "seo",
      severity: "info",
      message: "URL is disallowed by robots.txt; skipped content analysis.",
      fix: "If this page should be crawlable, remove or narrow the matching Disallow rule in robots.txt.",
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
      security: null,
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
      category: "seo",
      severity: "error",
      message: `Failed to fetch page: ${fetchRes.error}`,
      fix: "Confirm the URL is reachable and not blocked by a firewall/WAF for automated clients; check DNS and TLS configuration.",
    });
  } else if (fetchRes.statusCode && fetchRes.statusCode >= 400) {
    issues.push({
      code: "bad-status-code",
      category: "seo",
      severity: "error",
      message: `Page returned HTTP ${fetchRes.statusCode}.`,
      fix:
        fetchRes.statusCode === 404
          ? "Fix the broken link/reference pointing here, or add a redirect to the correct URL."
          : "Investigate the server error and correct it, or remove links pointing to this URL.",
    });
  }

  let onPage: PageResult["onPage"] = null;
  let links: PageResult["links"] = [];

  if (fetchRes.body && fetchRes.contentType?.includes("text/html")) {
    // Always parse: links are needed for crawling/broken-link checks
    // regardless of whether SEO issues themselves are reported.
    const analyzed = analyzeOnPage(fetchRes.body, url);
    onPage = analyzed.onPage;
    links = analyzed.links;
    if (options.checks.seo) {
      issues.push(...analyzed.issues);
    }

    if (options.checks.agentReadiness) {
      issues.push(...analyzePageAgentReadiness(onPage, fetchRes.body));
    }
  }

  let performance: PageResult["performance"] = null;
  if (
    options.checks.performance &&
    options.runLighthouse &&
    fetchRes.ok &&
    !options.signal?.aborted
  ) {
    performance = await analyzePerformance(url);
    if (
      performance.performanceScore !== null &&
      performance.performanceScore < 50
    ) {
      issues.push({
        code: "low-performance-score",
        category: "performance",
        severity: "warning",
        message: `Lighthouse performance score is ${performance.performanceScore}/100.`,
        fix: "Run a full Lighthouse trace to find the biggest opportunities (usually images, JS bundle size, or render-blocking resources).",
      });
    }
    if (performance.lcpMs !== null && performance.lcpMs > 2500) {
      issues.push({
        code: "poor-lcp",
        category: "performance",
        severity: "warning",
        message: `Largest Contentful Paint is ${(performance.lcpMs / 1000).toFixed(2)}s (target < 2.5s).`,
        fix: "Preload/optimize the largest above-the-fold image or text block, and remove render-blocking CSS/JS before it.",
      });
    }
    if (performance.clsScore !== null && performance.clsScore > 0.1) {
      issues.push({
        code: "poor-cls",
        category: "performance",
        severity: "warning",
        message: `Cumulative Layout Shift is ${performance.clsScore.toFixed(3)} (target < 0.1).`,
        fix: "Reserve space (width/height or aspect-ratio) for images, ads, and embeds so they don't shift layout after loading.",
      });
    }
  }

  let security: PageResult["security"] = null;
  if (options.checks.security && fetchRes.statusCode !== null) {
    const analyzed = analyzePageSecurity(
      fetchRes.headers,
      fetchRes.setCookieHeaders,
      fetchRes.body,
      url,
    );
    security = analyzed.security;
    issues.push(...analyzed.issues);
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
    security,
    loadTimeMs: fetchRes.loadTimeMs,
  };
}
