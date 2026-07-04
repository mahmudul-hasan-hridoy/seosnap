import * as cheerio from "cheerio";
import type { HeadingOutline, HreflangEntry, ImageInfo, Issue, LinkInfo, OnPageData } from "../types/index.js";
import { isSameHost, resolveUrl } from "../utils/url.js";

const TITLE_MIN = 30;
const TITLE_MAX = 60;
const META_DESC_MIN = 70;
const META_DESC_MAX = 160;

export function analyzeOnPage(
  html: string,
  pageUrl: string
): { onPage: OnPageData; links: LinkInfo[]; issues: Issue[] } {
  const $ = cheerio.load(html);
  const issues: Issue[] = [];

  // --- Title ---
  const title = $("title").first().text().trim() || null;
  const titleLength = title?.length ?? 0;
  if (!title) {
    issues.push({ code: "missing-title", severity: "error", message: "Page is missing a <title> tag." });
  } else if (titleLength < TITLE_MIN) {
    issues.push({
      code: "title-too-short",
      severity: "warning",
      message: `Title is ${titleLength} characters; aim for ${TITLE_MIN}-${TITLE_MAX}.`,
      detail: title,
    });
  } else if (titleLength > TITLE_MAX) {
    issues.push({
      code: "title-too-long",
      severity: "warning",
      message: `Title is ${titleLength} characters and may be truncated in search results; aim for ${TITLE_MIN}-${TITLE_MAX}.`,
      detail: title,
    });
  }

  // --- Meta description ---
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || null;
  const metaDescriptionLength = metaDescription?.length ?? 0;
  if (!metaDescription) {
    issues.push({
      code: "missing-meta-description",
      severity: "error",
      message: "Page is missing a meta description.",
    });
  } else if (metaDescriptionLength < META_DESC_MIN) {
    issues.push({
      code: "meta-description-too-short",
      severity: "warning",
      message: `Meta description is ${metaDescriptionLength} characters; aim for ${META_DESC_MIN}-${META_DESC_MAX}.`,
    });
  } else if (metaDescriptionLength > META_DESC_MAX) {
    issues.push({
      code: "meta-description-too-long",
      severity: "warning",
      message: `Meta description is ${metaDescriptionLength} characters and may be truncated; aim for ${META_DESC_MIN}-${META_DESC_MAX}.`,
    });
  }

  // --- Headings ---
  const h1Elements = $("h1");
  const h1s = h1Elements.map((_, el) => $(el).text().trim()).get();
  if (h1s.length === 0) {
    issues.push({ code: "missing-h1", severity: "error", message: "Page has no <h1> heading." });
  } else if (h1s.length > 1) {
    issues.push({
      code: "multiple-h1",
      severity: "warning",
      message: `Page has ${h1s.length} <h1> tags; search engines prefer a single primary heading.`,
    });
  }

  const headingOutline: HeadingOutline[] = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const level = Number(el.tagName.slice(1)) as HeadingOutline["level"];
    const text = $(el).text().trim();
    if (text) headingOutline.push({ level, text });
  });
  let prevLevel = 0;
  for (const heading of headingOutline) {
    if (prevLevel !== 0 && heading.level > prevLevel + 1) {
      issues.push({
        code: "heading-order-skip",
        severity: "info",
        message: `Heading level jumps from H${prevLevel} to H${heading.level} ("${heading.text.slice(0, 50)}").`,
      });
    }
    prevLevel = heading.level;
  }

  // --- Images / alt text ---
  const images: ImageInfo[] = [];
  $("img").each((_, el) => {
    const src = $(el).attr("src") || $(el).attr("data-src") || "";
    const altAttr = $(el).attr("alt");
    const hasAlt = altAttr !== undefined && altAttr.trim().length > 0;
    images.push({ src, alt: altAttr ?? null, hasAlt });
  });
  const missingAltCount = images.filter((img) => !img.hasAlt).length;
  if (missingAltCount > 0) {
    issues.push({
      code: "images-missing-alt",
      severity: "warning",
      message: `${missingAltCount} of ${images.length} image(s) are missing alt text.`,
    });
  }

  // --- Word count (visible text, rough) ---
  $("script, style, noscript").remove();
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText.length === 0 ? 0 : bodyText.split(" ").length;
  if (wordCount > 0 && wordCount < 300) {
    issues.push({
      code: "thin-content",
      severity: "info",
      message: `Page has approximately ${wordCount} words, which may be considered thin content.`,
    });
  }

  // --- Lang / viewport ---
  const lang = $("html").attr("lang") || null;
  if (!lang) {
    issues.push({ code: "missing-lang", severity: "warning", message: "The <html> tag is missing a lang attribute." });
  }
  const viewportTag = $('meta[name="viewport"]').attr("content") || null;
  if (!viewportTag) {
    issues.push({
      code: "missing-viewport",
      severity: "warning",
      message: "Page is missing a responsive viewport meta tag.",
    });
  } else if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b/i.test(viewportTag)) {
    issues.push({
      code: "viewport-blocks-zoom",
      severity: "warning",
      message: "Viewport meta tag disables pinch-zoom, which harms mobile usability and accessibility.",
    });
  }

  // --- Canonical ---
  const canonical = $('link[rel="canonical"]').attr("href") || null;
  if (!canonical) {
    issues.push({
      code: "missing-canonical",
      severity: "info",
      message: "Page has no canonical link tag.",
    });
  }

  // --- Robots meta ---
  const robotsMeta = $('meta[name="robots"]').attr("content") || null;
  if (robotsMeta && /noindex/i.test(robotsMeta)) {
    issues.push({
      code: "noindex",
      severity: "warning",
      message: `Page has a noindex robots directive: "${robotsMeta}".`,
    });
  }

  // --- Open Graph ---
  const openGraph: Record<string, string> = {};
  $('meta[property^="og:"]').each((_, el) => {
    const prop = $(el).attr("property");
    const content = $(el).attr("content");
    if (prop && content) openGraph[prop] = content;
  });
  if (!openGraph["og:title"] || !openGraph["og:description"] || !openGraph["og:image"]) {
    issues.push({
      code: "incomplete-open-graph",
      severity: "info",
      message: "Open Graph tags (og:title, og:description, og:image) are incomplete, which may affect social share previews.",
    });
  }

  // --- Hreflang ---
  const hreflangs: HreflangEntry[] = [];
  $('link[rel="alternate"][hreflang]').each((_, el) => {
    const lang = $(el).attr("hreflang");
    const href = $(el).attr("href");
    if (lang && href) hreflangs.push({ lang, href });
  });
  const hreflangLangs = hreflangs.map((h) => h.lang.toLowerCase());
  const hasXDefault = hreflangLangs.includes("x-default");
  const uniqueLangs = new Set(hreflangLangs.filter((l) => l !== "x-default"));
  if (hreflangs.length > 0 && uniqueLangs.size !== hreflangLangs.filter((l) => l !== "x-default").length) {
    issues.push({
      code: "duplicate-hreflang",
      severity: "warning",
      message: "Page has duplicate hreflang entries for the same language.",
    });
  }
  if (hreflangs.length > 1 && !hasXDefault) {
    issues.push({
      code: "missing-hreflang-x-default",
      severity: "info",
      message: "Page has hreflang alternates but no x-default fallback.",
    });
  }

  // --- Structured data ---
  const structuredDataTypes: string[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).text());
      const entries = Array.isArray(parsed) ? parsed : [parsed];
      for (const entry of entries) {
        if (entry && typeof entry === "object" && "@type" in entry) {
          structuredDataTypes.push(String((entry as Record<string, unknown>)["@type"]));
        }
      }
    } catch {
      issues.push({
        code: "invalid-structured-data",
        severity: "warning",
        message: "A JSON-LD structured data block could not be parsed (invalid JSON).",
      });
    }
  });

  // --- Links (for crawler + broken link checking) ---
  const host = new URL(pageUrl).host;
  const links: LinkInfo[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const trimmed = href.trim();
    if (!trimmed || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:") || trimmed.startsWith("javascript:")) {
      return;
    }
    const resolvedUrl = resolveUrl(trimmed, pageUrl);
    links.push({
      href: trimmed,
      resolvedUrl,
      text: $(el).text().trim().slice(0, 120),
      isInternal: resolvedUrl ? isSameHost(resolvedUrl, host) : false,
      rel: $(el).attr("rel") || null,
    });
  });

  const onPage: OnPageData = {
    title,
    titleLength,
    metaDescription,
    metaDescriptionLength,
    h1s,
    headingOutline,
    images,
    wordCount,
    lang,
    viewportTag,
    canonical,
    robotsMeta,
    openGraph,
    structuredDataTypes,
    hreflangs,
  };

  return { onPage, links, issues };
}
