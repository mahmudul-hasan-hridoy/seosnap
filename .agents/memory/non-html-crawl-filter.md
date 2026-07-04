---
name: Non-HTML resource filter for BFS crawler
description: Why and how the crawler skips non-HTML file extensions from the crawl queue
---

**Rule:** The BFS crawler (`src/crawler/crawl.ts`) must not enqueue URLs whose path ends with a non-HTML file extension. Such URLs (PDFs, images, JS/CSS, XML, fonts, archives, plain text…) have no on-page SEO data (no title, H1, meta description) and auditing them produces empty/misleading page results.

**Why:** Before this fix the crawler fetched and "audited" sitemap.xml, robots.txt, .pdf files, and other assets as if they were HTML pages. This wasted bandwidth and polluted the report.

**How to apply:** `isNonHtmlResource(url)` in `src/utils/url.ts` checks the last path segment's extension (case-insensitive). The BFS queue-push guard in `crawl.ts` calls it before adding any internal link. Link validity is still checked separately via HEAD requests by `findBrokenLinks()`.

The extension denylist lives in `NON_HTML_EXTENSIONS` in `url.ts` — extend it there if new types need to be excluded.
