import pLimit from "p-limit";
import _robotsParser from "robots-parser";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const robotsParser = ((_robotsParser as any).default ?? _robotsParser) as (url: string, robotstxt: string) => import("../types/index.js").Robots;
import { fetchPage } from "../utils/http.js";
import { fetchSitemapUrls } from "../analyzers/technical.js";
import { normalizeUrl } from "../utils/url.js";
import { auditOnePage } from "./auditPage.js";
import type { CrawlOptions, PageResult, Robots } from "../types/index.js";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Audits exactly the URLs a site declares in its sitemap.xml (following
 * sitemap indexes), rather than discovering pages by following <a> links.
 * Useful for sites with client-side routing or link graphs that don't
 * reflect the full set of indexable pages.
 */
export async function crawlFromSitemap(
  options: CrawlOptions,
  onProgress?: (visited: number, total: number, currentUrl: string) => void
): Promise<PageResult[]> {
  const startUrl = normalizeUrl(options.baseUrl);
  const origin = new URL(startUrl).origin;

  let robotsRules: Robots | null = null;
  let sitemapCandidate = `${origin}/sitemap.xml`;

  if (options.respectRobots) {
    const robotsUrl = `${origin}/robots.txt`;
    const robotsRes = await fetchPage(robotsUrl, options.userAgent, {
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      signal: options.signal,
    });
    if (robotsRes.ok && robotsRes.body) {
      const parsedRobots = robotsParser(robotsUrl, robotsRes.body);
      robotsRules = parsedRobots;
      const declaredSitemaps = parsedRobots.getSitemaps();
      if (declaredSitemaps.length > 0) sitemapCandidate = declaredSitemaps[0];
    }
  }

  const urls = await fetchSitemapUrls(
    sitemapCandidate,
    options.userAgent,
    options.timeoutMs,
    options.maxRetries,
    options.maxPages,
    options.signal
  );

  if (urls.length === 0) {
    throw new Error(
      `No URLs found in sitemap at ${sitemapCandidate}. Check the sitemap exists and is reachable, or use --mode links instead.`
    );
  }

  const limit = pLimit(options.concurrency);
  let completed = 0;

  const results = await Promise.all(
    urls.map((url) =>
      limit(async () => {
        if (options.signal?.aborted) {
          return {
            url,
            statusCode: null,
            redirectedTo: null,
            contentType: null,
            fetchError: "Aborted",
            depth: 0,
            onPage: null,
            links: [],
            issues: [],
            performance: null,
            loadTimeMs: null,
          } satisfies PageResult;
        }

        completed++;
        onProgress?.(completed, urls.length, url);

        if (options.requestDelayMs > 0) {
          await sleep(options.requestDelayMs);
        }

        return auditOnePage(url, 0, options, robotsRules);
      })
    )
  );

  return results;
}
