import { parseStringPromise } from "xml2js";
import _robotsParser from "robots-parser";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const robotsParser = ((_robotsParser as any).default ?? _robotsParser) as (
  url: string,
  robotstxt: string,
) => import("../types/index.js").Robots;
import { fetchPage } from "../utils/http.js";
import type { AiCrawlerRule, SiteTechnicalData } from "../types/index.js";

/**
 * User-agents worth checking explicitly because they drive AI answer engines
 * and training crawlers rather than classic search indexing. Site owners in
 * 2026 frequently want to allow/deny these independently of Googlebot.
 */
const AI_CRAWLER_AGENTS = [
  "GPTBot",
  "ChatGPT-User",
  "ClaudeBot",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "CCBot",
  "Applebot-Extended",
  "Bytespider",
];

/**
 * Fetches and evaluates /robots.txt and any sitemap(s) it references (or the
 * conventional /sitemap.xml location as a fallback), plus AI-crawler access
 * rules and llms.txt discovery.
 */
export async function analyzeTechnical(
  baseUrl: string,
  userAgent: string,
  timeoutMs: number,
  maxRetries: number,
  signal?: AbortSignal,
): Promise<SiteTechnicalData> {
  const origin = new URL(baseUrl).origin;
  const robotsUrl = `${origin}/robots.txt`;
  const fetchOpts = { timeoutMs, maxRetries, signal };
  const robotsRes = await fetchPage(robotsUrl, userAgent, fetchOpts);

  let sitemapUrls: string[] = [];
  let disallowsRoot = false;
  const aiCrawlers: AiCrawlerRule[] = [];

  if (robotsRes.ok && robotsRes.body) {
    const parsed = robotsParser(robotsUrl, robotsRes.body);
    sitemapUrls = parsed.getSitemaps();
    disallowsRoot =
      parsed.isAllowed(origin + "/", userAgent) === false &&
      parsed.isAllowed(origin + "/", "*") === false;

    for (const agent of AI_CRAWLER_AGENTS) {
      const result = parsed.isAllowed(origin + "/", agent);
      aiCrawlers.push({ agent, allowed: result ?? null });
    }
  } else {
    // No robots.txt at all means everything, including AI crawlers, is implicitly allowed.
    for (const agent of AI_CRAWLER_AGENTS) {
      aiCrawlers.push({ agent, allowed: true });
    }
  }

  const technical: SiteTechnicalData = {
    robotsTxt: {
      found: robotsRes.ok,
      url: robotsUrl,
      sitemapUrls,
      disallowsRoot,
    },
    sitemap: {
      found: false,
      url: null,
      urlCount: 0,
      parseError: null,
    },
    https: new URL(baseUrl).protocol === "https:",
    aiCrawlers,
    llmsTxt: {
      found: false,
      url: `${origin}/llms.txt`,
    },
  };

  const sitemapCandidate = sitemapUrls[0] ?? `${origin}/sitemap.xml`;
  const [sitemapRes, llmsTxtRes] = await Promise.all([
    fetchPage(sitemapCandidate, userAgent, fetchOpts),
    fetchPage(technical.llmsTxt.url, userAgent, fetchOpts),
  ]);

  technical.llmsTxt.found = llmsTxtRes.ok;

  if (sitemapRes.ok && sitemapRes.body) {
    technical.sitemap.found = true;
    technical.sitemap.url = sitemapCandidate;
    try {
      const parsed = await parseStringPromise(sitemapRes.body);
      if (parsed.urlset?.url) {
        technical.sitemap.urlCount = parsed.urlset.url.length;
      } else if (parsed.sitemapindex?.sitemap) {
        technical.sitemap.urlCount = parsed.sitemapindex.sitemap.length;
      }
    } catch (err) {
      technical.sitemap.parseError =
        err instanceof Error ? err.message : String(err);
    }
  }

  return technical;
}

/**
 * Extracts every <loc> URL from a sitemap (or recursively from a sitemap
 * index), used by --mode sitemap to audit exactly the URLs the site has
 * declared rather than whatever the link graph happens to reach.
 */
export async function fetchSitemapUrls(
  sitemapUrl: string,
  userAgent: string,
  timeoutMs: number,
  maxRetries: number,
  maxUrls: number,
  signal?: AbortSignal,
  _depth = 0,
): Promise<string[]> {
  if (_depth > 3) return []; // guard against pathological sitemap-index recursion

  const res = await fetchPage(sitemapUrl, userAgent, {
    timeoutMs,
    maxRetries,
    signal,
  });
  if (!res.ok || !res.body) return [];

  try {
    const parsed = await parseStringPromise(res.body);

    if (parsed.urlset?.url) {
      const urls: string[] = parsed.urlset.url
        .map((entry: { loc?: string[] }) => entry.loc?.[0])
        .filter((loc: string | undefined): loc is string => Boolean(loc));
      return urls.slice(0, maxUrls);
    }

    if (parsed.sitemapindex?.sitemap) {
      const childSitemaps: string[] = parsed.sitemapindex.sitemap
        .map((entry: { loc?: string[] }) => entry.loc?.[0])
        .filter((loc: string | undefined): loc is string => Boolean(loc));

      const allUrls: string[] = [];
      for (const child of childSitemaps) {
        if (allUrls.length >= maxUrls) break;
        const childUrls = await fetchSitemapUrls(
          child,
          userAgent,
          timeoutMs,
          maxRetries,
          maxUrls - allUrls.length,
          signal,
          _depth + 1,
        );
        allUrls.push(...childUrls);
      }
      return allUrls.slice(0, maxUrls);
    }
  } catch {
    return [];
  }

  return [];
}
