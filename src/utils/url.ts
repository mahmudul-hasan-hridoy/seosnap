/**
 * URL helpers used by the crawler and analyzers.
 */

/**
 * File extensions that are definitely not HTML pages. URLs with these
 * extensions are excluded from the BFS crawl queue — they have no on-page SEO
 * data (no title, H1, meta description) and should not be fully fetched and
 * analysed as pages. They are still validated for existence by the link checker
 * via lightweight HEAD requests.
 */
const NON_HTML_EXTENSIONS = new Set([
  // Documents
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp",
  // Images
  "jpg", "jpeg", "png", "gif", "webp", "svg", "ico", "bmp", "tiff", "avif",
  // Media
  "mp4", "mp3", "wav", "webm", "ogg", "avi", "mov", "mkv", "flac", "aac",
  // Archives
  "zip", "tar", "gz", "rar", "7z", "bz2",
  // Static assets
  "js", "mjs", "cjs", "css", "map",
  // Data / feeds (no on-page HTML SEO value)
  "json", "jsonld", "csv", "xml", "rss", "atom",
  // Plain text (no on-page HTML SEO value)
  "txt",
  // Fonts
  "woff", "woff2", "ttf", "eot", "otf",
]);

/**
 * Returns true when the URL's path ends with a non-HTML file extension.
 * Such URLs should be excluded from the BFS crawl queue; the link checker
 * will still verify they exist via a HEAD request.
 */
export function isNonHtmlResource(url: string): boolean {
  try {
    const { pathname } = new URL(url);
    const lastSegment = pathname.split("/").pop() ?? "";
    const dotIndex = lastSegment.lastIndexOf(".");
    if (dotIndex === -1) return false; // no extension → treat as potential HTML
    const ext = lastSegment.slice(dotIndex + 1).toLowerCase();
    return NON_HTML_EXTENSIONS.has(ext);
  } catch {
    return false;
  }
}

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
