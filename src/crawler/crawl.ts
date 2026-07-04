import pLimit from "p-limit";
import _robotsParser from "robots-parser";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const robotsParser = ((_robotsParser as any).default ?? _robotsParser) as (url: string, robotstxt: string) => import("../types/index.js").Robots;
import { fetchPage } from "../utils/http.js";
import { normalizeUrl, isSameHost, getHost, isNonHtmlResource } from "../utils/url.js";
import { auditOnePage } from "./auditPage.js";
import type { CrawlOptions, PageResult, Robots } from "../types/index.js";

interface QueueItem {
  url: string;
  depth: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Breadth-first crawl starting from baseUrl, staying on the same host,
 * bounded by maxDepth and maxPages. Each page is fetched, analyzed for
 * on-page SEO issues, optionally Lighthouse-audited, and its outbound
 * links are added to the frontier.
 */
export async function crawlSite(
  options: CrawlOptions,
  onProgress?: (visited: number, total: number, currentUrl: string) => void
): Promise<PageResult[]> {
  const startUrl = normalizeUrl(options.baseUrl);
  const host = getHost(startUrl);

  let robotsRules: Robots | null = null;
  if (options.respectRobots) {
    const robotsUrl = `${new URL(startUrl).origin}/robots.txt`;
    const robotsRes = await fetchPage(robotsUrl, options.userAgent, {
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      signal: options.signal,
    });
    if (robotsRes.ok && robotsRes.body) {
      robotsRules = robotsParser(robotsUrl, robotsRes.body);
    }
  }

  const visited = new Set<string>();
  const queue: QueueItem[] = [{ url: startUrl, depth: 0 }];
  const results: PageResult[] = [];
  const limit = pLimit(options.concurrency);

  while (queue.length > 0 && visited.size < options.maxPages) {
    if (options.signal?.aborted) break;

    const batch: QueueItem[] = [];
    while (queue.length > 0 && batch.length < options.concurrency && visited.size < options.maxPages) {
      const item = queue.shift()!;
      if (visited.has(item.url)) continue;
      visited.add(item.url);
      batch.push(item);
    }
    if (batch.length === 0) break;

    const pageResults = await Promise.all(
      batch.map((item) =>
        limit(async () => {
          if (options.signal?.aborted) {
            return {
              url: item.url,
              statusCode: null,
              redirectedTo: null,
              contentType: null,
              fetchError: "Aborted",
              depth: item.depth,
              onPage: null,
              links: [],
              issues: [],
              performance: null,
              loadTimeMs: null,
            } satisfies PageResult;
          }

          onProgress?.(visited.size, options.maxPages, item.url);

          if (options.requestDelayMs > 0) {
            await sleep(options.requestDelayMs);
          }

          const result = await auditOnePage(item.url, item.depth, options, robotsRules);

          if (item.depth < options.maxDepth) {
            for (const link of result.links) {
              if (
                link.resolvedUrl &&
                link.isInternal &&
                isSameHost(link.resolvedUrl, host) &&
                !visited.has(link.resolvedUrl) &&
                // Skip non-HTML resources (PDFs, images, fonts, .xml, .txt, etc.)
                // They have no on-page SEO data and are validated by the link checker.
                !isNonHtmlResource(link.resolvedUrl)
              ) {
                queue.push({ url: link.resolvedUrl, depth: item.depth + 1 });
              }
            }
          }

          return result;
        })
      )
    );

    results.push(...pageResults);
  }

  return results;
}
