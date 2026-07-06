import * as cheerio from "cheerio";
import type {
  HeadingOutline,
  HreflangEntry,
  ImageInfo,
  Issue,
  LinkInfo,
  OnPageData,
} from "../types/index.js";
import { isSameHost, resolveUrl } from "../utils/url.js";

const TITLE_MIN = 30;
const TITLE_MAX = 60;
const META_DESC_MIN = 70;
const META_DESC_MAX = 160;

export function analyzeOnPage(
  html: string,
  pageUrl: string,
): { onPage: OnPageData; links: LinkInfo[]; issues: Issue[] } {
  const $ = cheerio.load(html);
  const issues: Issue[] = [];

  // --- Title ---
  const title = $("title").first().text().trim() || null;
  const titleLength = title?.length ?? 0;
  if (!title) {
    issues.push({
      code: "missing-title",
      category: "seo",
      severity: "error",
      message: "Page is missing a <title> tag.",
      fix: `Add a unique, descriptive <title> in the <head>, ${TITLE_MIN}-${TITLE_MAX} characters long.`,
    });
  } else if (titleLength < TITLE_MIN) {
    issues.push({
      code: "title-too-short",
      category: "seo",
      severity: "warning",
      message: `Title is ${titleLength} characters; aim for ${TITLE_MIN}-${TITLE_MAX}.`,
      detail: title,
      fix: "Expand the title to include the primary keyword and a value proposition or brand name.",
    });
  } else if (titleLength > TITLE_MAX) {
    issues.push({
      code: "title-too-long",
      category: "seo",
      severity: "warning",
      message: `Title is ${titleLength} characters and may be truncated in search results; aim for ${TITLE_MIN}-${TITLE_MAX}.`,
      detail: title,
      fix: "Shorten the title, moving secondary keywords or branding to the end where truncation is safer.",
    });
  }

  // --- Meta description ---
  const metaDescription =
    $('meta[name="description"]').attr("content")?.trim() || null;
  const metaDescriptionLength = metaDescription?.length ?? 0;
  if (!metaDescription) {
    issues.push({
      code: "missing-meta-description",
      category: "seo",
      severity: "error",
      message: "Page is missing a meta description.",
      fix: `Add <meta name="description" content="..."> summarizing the page in ${META_DESC_MIN}-${META_DESC_MAX} characters.`,
    });
  } else if (metaDescriptionLength < META_DESC_MIN) {
    issues.push({
      code: "meta-description-too-short",
      category: "seo",
      severity: "warning",
      message: `Meta description is ${metaDescriptionLength} characters; aim for ${META_DESC_MIN}-${META_DESC_MAX}.`,
      fix: "Expand the description with a concrete summary of page content and a reason to click through.",
    });
  } else if (metaDescriptionLength > META_DESC_MAX) {
    issues.push({
      code: "meta-description-too-long",
      category: "seo",
      severity: "warning",
      message: `Meta description is ${metaDescriptionLength} characters and may be truncated; aim for ${META_DESC_MIN}-${META_DESC_MAX}.`,
      fix: "Trim the description so the key message appears before the truncation point.",
    });
  }

  // --- Headings ---
  const h1Elements = $("h1");
  const h1s = h1Elements.map((_, el) => $(el).text().trim()).get();
  if (h1s.length === 0) {
    issues.push({
      code: "missing-h1",
      category: "seo",
      severity: "error",
      message: "Page has no <h1> heading.",
      fix: "Add a single <h1> that states the page's main topic.",
    });
  } else if (h1s.length > 1) {
    issues.push({
      code: "multiple-h1",
      category: "seo",
      severity: "warning",
      message: `Page has ${h1s.length} <h1> tags; search engines prefer a single primary heading.`,
      fix: "Keep one <h1> for the main topic and demote the others to <h2> or lower.",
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
        category: "seo",
        severity: "info",
        message: `Heading level jumps from H${prevLevel} to H${heading.level} ("${heading.text.slice(0, 50)}").`,
        fix: "Use heading levels in sequence (don't skip, e.g. H2 straight to H4) so the outline stays a valid document structure.",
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
      category: "seo",
      severity: "warning",
      message: `${missingAltCount} of ${images.length} image(s) are missing alt text.`,
      fix: 'Add descriptive alt="" text to every content image; use alt="" (empty) only for purely decorative images.',
    });
  }

  // --- Word count (visible text, rough) ---
  $("script, style, noscript").remove();
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText.length === 0 ? 0 : bodyText.split(" ").length;
  if (wordCount > 0 && wordCount < 300) {
    issues.push({
      code: "thin-content",
      category: "seo",
      severity: "info",
      message: `Page has approximately ${wordCount} words, which may be considered thin content.`,
      fix: "Expand the page with substantive, unique content, or consolidate it with a related page if it can't stand alone.",
    });
  }

  // --- Lang / viewport ---
  const lang = $("html").attr("lang") || null;
  if (!lang) {
    issues.push({
      code: "missing-lang",
      category: "seo",
      severity: "warning",
      message: "The <html> tag is missing a lang attribute.",
      fix: '<html lang="en"> (or the appropriate language code) so search engines and assistive tech know the page language.',
    });
  }
  const viewportTag = $('meta[name="viewport"]').attr("content") || null;
  if (!viewportTag) {
    issues.push({
      code: "missing-viewport",
      category: "seo",
      severity: "warning",
      message: "Page is missing a responsive viewport meta tag.",
      fix: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    });
  } else if (
    /user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b/i.test(viewportTag)
  ) {
    issues.push({
      code: "viewport-blocks-zoom",
      category: "seo",
      severity: "warning",
      message:
        "Viewport meta tag disables pinch-zoom, which harms mobile usability and accessibility.",
      fix: "Remove user-scalable=no and maximum-scale=1 from the viewport meta tag.",
    });
  }

  // --- Canonical ---
  const canonical = $('link[rel="canonical"]').attr("href") || null;
  if (!canonical) {
    issues.push({
      code: "missing-canonical",
      category: "seo",
      severity: "info",
      message: "Page has no canonical link tag.",
      fix: '<link rel="canonical" href="..."> pointing to the preferred URL for this content.',
    });
  }

  // --- Robots meta ---
  const robotsMeta = $('meta[name="robots"]').attr("content") || null;
  if (robotsMeta && /noindex/i.test(robotsMeta)) {
    issues.push({
      code: "noindex",
      category: "seo",
      severity: "warning",
      message: `Page has a noindex robots directive: "${robotsMeta}".`,
      fix: "Remove the noindex directive if this page should appear in search results, or confirm it's intentional.",
    });
  }

  // --- Open Graph ---
  const openGraph: Record<string, string> = {};
  $('meta[property^="og:"]').each((_, el) => {
    const prop = $(el).attr("property");
    const content = $(el).attr("content");
    if (prop && content) openGraph[prop] = content;
  });
  if (
    !openGraph["og:title"] ||
    !openGraph["og:description"] ||
    !openGraph["og:image"]
  ) {
    issues.push({
      code: "incomplete-open-graph",
      category: "seo",
      severity: "info",
      message:
        "Open Graph tags (og:title, og:description, og:image) are incomplete, which may affect social share previews.",
      fix: "Add the missing og:title / og:description / og:image meta tags.",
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
  const nonDefaultLangs = hreflangLangs.filter((l) => l !== "x-default");
  const uniqueLangs = new Set(nonDefaultLangs);
  if (hreflangs.length > 0 && uniqueLangs.size !== nonDefaultLangs.length) {
    issues.push({
      code: "duplicate-hreflang",
      category: "seo",
      severity: "warning",
      message: "Page has duplicate hreflang entries for the same language.",
      fix: "Keep exactly one hreflang tag per language/region so search engines don't have to guess which is authoritative.",
    });
  }
  if (hreflangs.length > 1 && !hasXDefault) {
    issues.push({
      code: "missing-hreflang-x-default",
      category: "seo",
      severity: "info",
      message: "Page has hreflang alternates but no x-default fallback.",
      fix: 'Add <link rel="alternate" hreflang="x-default" href="..."> for visitors whose language doesn\'t match any listed variant.',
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
          structuredDataTypes.push(
            String((entry as Record<string, unknown>)["@type"]),
          );
        }
      }
    } catch {
      issues.push({
        code: "invalid-structured-data",
        category: "seo",
        severity: "warning",
        message:
          "A JSON-LD structured data block could not be parsed (invalid JSON).",
        fix: "Validate the JSON-LD block (e.g. with Google's Rich Results Test) and fix the syntax error.",
      });
    }
  });

  // --- Links (for crawler + broken link checking) ---
  const host = new URL(pageUrl).host;
  const links: LinkInfo[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const trimmed = href.trim();
    if (
      !trimmed ||
      trimmed.startsWith("mailto:") ||
      trimmed.startsWith("tel:") ||
      trimmed.startsWith("javascript:")
    ) {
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
