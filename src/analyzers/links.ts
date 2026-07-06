import pLimit from "p-limit";
import { checkLinkStatus } from "../utils/http.js";
import type { BrokenLink, PageResult } from "../types/index.js";

/**
 * Deduplicates every link discovered across crawled pages and checks each
 * unique URL once, tracking which pages referenced it.
 */
export async function findBrokenLinks(
  pages: PageResult[],
  userAgent: string,
  timeoutMs: number,
  concurrency: number,
  includeExternal: boolean,
  signal?: AbortSignal,
): Promise<BrokenLink[]> {
  const linkToPages = new Map<string, Set<string>>();
  const crawledUrls = new Set(pages.map((p) => p.url));

  for (const page of pages) {
    for (const link of page.links) {
      if (!link.resolvedUrl) continue;
      if (!includeExternal && !link.isInternal) continue;
      // Internal links already crawled are already status-checked as pages; skip re-checking them here.
      if (link.isInternal && crawledUrls.has(link.resolvedUrl)) continue;

      if (!linkToPages.has(link.resolvedUrl)) {
        linkToPages.set(link.resolvedUrl, new Set());
      }
      linkToPages.get(link.resolvedUrl)!.add(page.url);
    }
  }

  const limit = pLimit(concurrency);
  const uniqueUrls = [...linkToPages.keys()];

  const results = await Promise.all(
    uniqueUrls.map((url) =>
      limit(async () => {
        if (signal?.aborted) return { url, statusCode: null, error: "Aborted" };
        const { statusCode, error } = await checkLinkStatus(
          url,
          userAgent,
          timeoutMs,
          signal,
        );
        return { url, statusCode, error };
      }),
    ),
  );

  const broken: BrokenLink[] = [];
  for (const result of results) {
    const isBroken =
      result.error !== null ||
      (result.statusCode !== null && result.statusCode >= 400);
    if (isBroken) {
      broken.push({
        url: result.url,
        statusCode: result.statusCode,
        error: result.error,
        foundOnPages: [...(linkToPages.get(result.url) ?? [])],
      });
    }
  }

  return broken;
}
