import type {
  AgentReadinessData,
  Issue,
  OnPageData,
  SiteTechnicalData,
} from "../types/index.js";

/**
 * "Agent readiness" measures how easily an AI agent or answer engine (not
 * just a classic search crawler) can access, parse, and trust a page:
 * are AI crawlers allowed in, is there a machine-readable summary
 * (llms.txt), is structured data present, is the heading outline clean
 * enough to extract a reliable summary from, and is the content-to-markup
 * ratio reasonable rather than JS-shell-heavy.
 */
export function analyzePageAgentReadiness(
  onPage: OnPageData | null,
  html: string | null,
): Issue[] {
  const issues: Issue[] = [];
  if (!onPage) return issues;

  if (onPage.structuredDataTypes.length === 0) {
    issues.push({
      code: "no-structured-data-for-agents",
      category: "agent-readiness",
      severity: "info",
      message:
        "No JSON-LD structured data found; AI agents rely on this to understand entities on the page reliably.",
      fix: "Add JSON-LD (schema.org) markup describing the primary entity on the page (Article, Product, FAQPage, etc.).",
    });
  }

  const skips = countHeadingSkips(onPage.headingOutline.map((h) => h.level));
  if (onPage.headingOutline.length > 0 && skips > 0) {
    issues.push({
      code: "unclean-heading-structure-for-agents",
      category: "agent-readiness",
      severity: "info",
      message: `Heading structure has ${skips} level skip(s), making it harder for agents to extract a reliable outline/summary.`,
      fix: "Fix heading order (see SEO heading-order-skip issues) so agents can reliably derive a table of contents.",
    });
  }

  if (html) {
    const htmlSize = Buffer.byteLength(html, "utf-8");
    // Rough content-to-markup signal: extremely low word count relative to
    // a large HTML payload usually means a JS-rendered shell agents can't read.
    if (htmlSize > 50_000 && onPage.wordCount < 50) {
      issues.push({
        code: "js-shell-suspected",
        category: "agent-readiness",
        severity: "warning",
        message: `Page HTML is ${Math.round(htmlSize / 1024)}KB but only ~${onPage.wordCount} words of text are present in the initial HTML — likely a client-rendered shell.`,
        fix: "Use server-side rendering or static generation so meaningful content is present in the initial HTML response, not only after client-side JS runs.",
      });
    }
  }

  return issues;
}

function countHeadingSkips(levels: number[]): number {
  let skips = 0;
  let prev = 0;
  for (const level of levels) {
    if (prev !== 0 && level > prev + 1) skips++;
    prev = level;
  }
  return skips;
}

/**
 * Site-wide agent readiness score (0-100) and the underlying signals,
 * combining technical data already gathered with a lightweight sample of
 * per-page structured-data/heading quality.
 */
export function computeAgentReadiness(
  technical: SiteTechnicalData,
  samplePages: Array<OnPageData | null>,
): AgentReadinessData {
  const aiCrawlersAllowedCount = technical.aiCrawlers.filter(
    (c) => c.allowed === true,
  ).length;
  const aiCrawlersTotalCount = technical.aiCrawlers.length;

  const pagesWithData = samplePages.filter((p): p is OnPageData => p !== null);
  const hasStructuredData = pagesWithData.some(
    (p) => p.structuredDataTypes.length > 0,
  );
  const hasCanonical =
    pagesWithData.length > 0 &&
    pagesWithData.every((p) => p.canonical !== null);
  const cleanSemanticHeadings =
    pagesWithData.length > 0 &&
    pagesWithData.every(
      (p) => countHeadingSkips(p.headingOutline.map((h) => h.level)) === 0,
    );
  const textToCodeRatioOk =
    pagesWithData.length > 0 && pagesWithData.every((p) => p.wordCount >= 50);

  let score = 0;
  score +=
    aiCrawlersTotalCount > 0
      ? (aiCrawlersAllowedCount / aiCrawlersTotalCount) * 35
      : 35;
  score += technical.llmsTxt.found ? 15 : 0;
  score += hasStructuredData ? 20 : 0;
  score += cleanSemanticHeadings ? 15 : 0;
  score += hasCanonical ? 10 : 0;
  score += textToCodeRatioOk ? 5 : 0;

  return {
    score: Math.round(score),
    hasLlmsTxt: technical.llmsTxt.found,
    aiCrawlersAllowedCount,
    aiCrawlersTotalCount,
    hasStructuredData,
    cleanSemanticHeadings,
    hasCanonical,
    textToCodeRatioOk,
  };
}
