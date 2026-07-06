/**
 * URL helpers used by the crawler and analyzers.
 */

/** Strip fragments and trailing slashes (except root) so we don't re-crawl the same page twice. */
export function normalizeUrl(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.hash = "";
  // Drop common tracking params that would otherwise explode the crawl frontier.
  const trackingParams = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
  ];
  for (const param of trackingParams) {
    url.searchParams.delete(param);
  }
  let pathname = url.pathname;
  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }
  url.pathname = pathname;
  return url.toString();
}

export function resolveUrl(href: string, base: string): string | null {
  try {
    const resolved = new URL(href, base);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    return normalizeUrl(resolved.toString());
  } catch {
    return null;
  }
}

export function isSameHost(url: string, baseHost: string): boolean {
  try {
    return new URL(url).host === baseHost;
  } catch {
    return false;
  }
}

export function getHost(url: string): string {
  return new URL(url).host;
}
