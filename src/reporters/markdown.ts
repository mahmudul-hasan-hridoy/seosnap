import { writeFile } from "node:fs/promises";
import type { AuditReport, Severity } from "../types/index.js";

// ── Escaping helpers ─────────────────────────────────────────────────────────

/**
 * Escape a string for safe use inside a Markdown **table cell**.
 * - Collapses newlines → space (newlines break table row structure)
 * - Escapes pipe characters (break column structure)
 * - Escapes backticks (prevent unintended code span delimiters)
 * - Escapes angle brackets (prevent HTML injection in permissive renderers)
 */
function mdCell(str: string): string {
  return str
    .replace(/\r?\n|\r/g, " ")
    .replace(/`/g, "\\`")
    .replace(/\|/g, "\\|")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Escape a string for safe use in Markdown **body text** (headings, paragraphs,
 * list items). Prevents unintended formatting from special Markdown characters.
 */
function mdText(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/[`*_[\]()#>!~]/g, (c) => `\\${c}`)
    .replace(/\|/g, "\\|")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r?\n|\r/g, " ");
}

/**
 * Wrap a string in a Markdown inline code span, safely.
 * If the string contains backticks, they are replaced with a single quote
 * so the code span delimiter is never broken.
 */
function mdCode(str: string): string {
  const safe = str.replace(/`/g, "'").replace(/\r?\n|\r/g, " ");
  return `\`${safe}\``;
}

// ── Severity helpers ─────────────────────────────────────────────────────────

function severityEmoji(severity: Severity): string {
  if (severity === "error") return "🔴";
  if (severity === "warning") return "🟡";
  return "🔵";
}

function summaryEmoji(count: number, kind: "errors" | "warnings"): string {
  if (count === 0) return "✅";
  return kind === "errors" ? "🔴" : "🟡";
}

function checkmark(ok: boolean): string {
  return ok ? "✅" : "❌";
}

// ── Main render function ──────────────────────────────────────────────────────

export function renderMarkdownReport(report: AuditReport): string {
  const lines: string[] = [];
  const durationSec = (report.durationMs / 1000).toFixed(1);
  const safeBaseUrl = mdText(report.baseUrl);

  // ---------------------------------------------------------------------------
  // Header
  // ---------------------------------------------------------------------------
  lines.push(`# SEO Audit: ${safeBaseUrl}`);
  lines.push("");
  lines.push(`> Generated ${new Date(report.finishedAt).toUTCString()}`);
  lines.push("");
  lines.push(`Crawled **${report.pagesCrawled}** page(s) in **${durationSec}s**.`);
  lines.push("");

  // ---------------------------------------------------------------------------
  // Summary table
  // ---------------------------------------------------------------------------
  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | --- |");
  lines.push(`| ${summaryEmoji(report.summary.errors, "errors")} Errors | **${report.summary.errors}** |`);
  lines.push(`| ${summaryEmoji(report.summary.warnings, "warnings")} Warnings | **${report.summary.warnings}** |`);
  lines.push(`| 🔵 Info | ${report.summary.infos} |`);
  lines.push(`| 🔗 Broken links | ${report.brokenLinks.length} |`);
  lines.push(`| 📄 Duplicate titles | ${report.duplicateTitles.length} |`);
  lines.push(`| 📝 Duplicate meta descriptions | ${report.duplicateMetaDescriptions.length} |`);
  lines.push(`| 📦 Pages failed to load | ${report.pagesFailed} |`);
  if (report.summary.avgPerformanceScore != null) {
    lines.push(`| ⚡ Avg. Lighthouse Performance | ${report.summary.avgPerformanceScore}/100 |`);
  }
  if (report.summary.avgSeoScore != null) {
    lines.push(`| 🔍 Avg. Lighthouse SEO | ${report.summary.avgSeoScore}/100 |`);
  }
  lines.push("");

  // ---------------------------------------------------------------------------
  // Technical SEO
  // ---------------------------------------------------------------------------
  lines.push("## Technical SEO");
  lines.push("");
  lines.push(
    `- ${checkmark(report.technical.https)} **HTTPS** — ${
      report.technical.https ? "served over HTTPS" : "site is NOT using HTTPS"
    }`
  );
  lines.push(
    `- ${checkmark(report.technical.robotsTxt.found)} **robots.txt** — ${
      report.technical.robotsTxt.found
        ? `found at ${mdCode(report.technical.robotsTxt.url)}`
        : "not found at `/robots.txt`"
    }`
  );
  if (report.technical.robotsTxt.found && report.technical.robotsTxt.disallowsRoot) {
    lines.push(
      "  - ⚠️ **robots.txt is blocking the root URL** — check your Disallow rules."
    );
  }
  if (report.technical.robotsTxt.sitemapUrls.length > 0) {
    lines.push(
      `  - Sitemap declared in robots.txt: ${mdCode(report.technical.robotsTxt.sitemapUrls[0])}`
    );
  }
  lines.push(
    `- ${checkmark(report.technical.sitemap.found)} **Sitemap** — ${
      report.technical.sitemap.found
        ? `${report.technical.sitemap.urlCount} URL(s) at ${mdCode(report.technical.sitemap.url ?? "")}`
        : "not found"
    }${
      report.technical.sitemap.parseError
        ? ` *(parse error: ${mdText(report.technical.sitemap.parseError)})*`
        : ""
    }`
  );
  lines.push(
    `- ${checkmark(report.technical.llmsTxt.found)} **llms.txt** — ${
      report.technical.llmsTxt.found
        ? `found at ${mdCode(report.technical.llmsTxt.url)}`
        : "not found at `/llms.txt`"
    }`
  );
  lines.push("");

  // ---------------------------------------------------------------------------
  // AI Crawler Access
  // ---------------------------------------------------------------------------
  lines.push("## AI Crawler Access");
  lines.push("");
  lines.push("| Agent | Allowed |");
  lines.push("| --- | --- |");
  for (const rule of report.technical.aiCrawlers) {
    const status =
      rule.allowed === null ? "❓ unknown" : rule.allowed ? "✅ yes" : "❌ no";
    lines.push(`| ${mdCode(mdCell(rule.agent))} | ${status} |`);
  }
  lines.push("");

  // ---------------------------------------------------------------------------
  // Duplicate content
  // ---------------------------------------------------------------------------
  if (report.duplicateTitles.length > 0) {
    lines.push("## Duplicate Titles");
    lines.push("");
    for (const group of report.duplicateTitles) {
      lines.push(
        `### "${mdText(group.value || "(empty)")}" — ${group.urls.length} pages`
      );
      lines.push("");
      for (const url of group.urls) {
        lines.push(`- ${mdCode(url)}`);
      }
      lines.push("");
    }
  }

  if (report.duplicateMetaDescriptions.length > 0) {
    lines.push("## Duplicate Meta Descriptions");
    lines.push("");
    for (const group of report.duplicateMetaDescriptions) {
      lines.push(
        `### "${mdText(group.value || "(empty)")}" — ${group.urls.length} pages`
      );
      lines.push("");
      for (const url of group.urls) {
        lines.push(`- ${mdCode(url)}`);
      }
      lines.push("");
    }
  }

  // ---------------------------------------------------------------------------
  // Broken links
  // ---------------------------------------------------------------------------
  if (report.brokenLinks.length > 0) {
    lines.push("## Broken Links");
    lines.push("");
    lines.push("| URL | Status | Found on |");
    lines.push("| --- | --- | --- |");
    const shown = report.brokenLinks.slice(0, 100);
    for (const link of shown) {
      const status = mdCell(link.error ? link.error : `HTTP ${link.statusCode}`);
      const foundOn = link.foundOnPages
        .slice(0, 2)
        .map((p) => mdCode(mdCell(p)))
        .join(", ");
      lines.push(`| ${mdCode(mdCell(link.url))} | ${status} | ${foundOn} |`);
    }
    if (report.brokenLinks.length > 100) {
      lines.push("");
      lines.push(
        `*…and ${report.brokenLinks.length - 100} more broken links not shown.*`
      );
    }
    lines.push("");
  }

  // ---------------------------------------------------------------------------
  // Pages with issues (sorted: errors first, then warnings, then info)
  // ---------------------------------------------------------------------------
  const pagesWithIssues = report.pages.filter((p) => p.issues.length > 0);
  const pagesClean = report.pages.filter((p) => p.issues.length === 0);

  if (pagesWithIssues.length > 0) {
    lines.push("## Pages With Issues");
    lines.push("");

    const severityOrder: Severity[] = ["error", "warning", "info"];
    const sorted = [...pagesWithIssues].sort((a, b) => {
      const worstIdx = (p: typeof a): number => {
        for (let i = 0; i < severityOrder.length; i++) {
          if (p.issues.some((iss) => iss.severity === severityOrder[i])) return i;
        }
        return severityOrder.length;
      };
      return worstIdx(a) - worstIdx(b);
    });

    for (const page of sorted) {
      const errors = page.issues.filter((i) => i.severity === "error").length;
      const warnings = page.issues.filter((i) => i.severity === "warning").length;
      const infos = page.issues.filter((i) => i.severity === "info").length;

      const badge = [
        errors ? `${errors} error${errors > 1 ? "s" : ""}` : "",
        warnings ? `${warnings} warning${warnings > 1 ? "s" : ""}` : "",
        infos ? `${infos} info` : "",
      ]
        .filter(Boolean)
        .join(", ");

      // Headings use mdText; page URL is displayed as inline code
      lines.push(`### ${mdCode(page.url)}`);
      lines.push("");

      const metaParts: string[] = [];
      if (page.statusCode) metaParts.push(`HTTP ${page.statusCode}`);
      if (page.loadTimeMs != null) metaParts.push(`${page.loadTimeMs} ms`);
      if (page.onPage?.wordCount) metaParts.push(`${page.onPage.wordCount} words`);
      if (page.redirectedTo) metaParts.push(`→ ${mdText(page.redirectedTo)}`);
      if (metaParts.length) lines.push(`*${metaParts.join(" · ")}*`);
      lines.push("");
      if (badge) lines.push(`**Issues:** ${badge}`);
      lines.push("");

      for (const issue of page.issues) {
        lines.push(`- ${severityEmoji(issue.severity)} ${mdText(issue.message)}`);
      }

      // Lighthouse data if available
      if (
        page.performance &&
        (page.performance.performanceScore != null ||
          page.performance.seoScore != null)
      ) {
        lines.push("");
        const perfParts: string[] = [];
        if (page.performance.performanceScore != null)
          perfParts.push(`Performance: **${page.performance.performanceScore}/100**`);
        if (page.performance.seoScore != null)
          perfParts.push(`SEO: **${page.performance.seoScore}/100**`);
        if (page.performance.lcpMs != null)
          perfParts.push(`LCP: ${(page.performance.lcpMs / 1000).toFixed(2)}s`);
        if (page.performance.clsScore != null)
          perfParts.push(`CLS: ${page.performance.clsScore.toFixed(3)}`);
        lines.push(`> 💡 ${perfParts.join(" · ")}`);
      }
      lines.push("");
    }
  }

  // ---------------------------------------------------------------------------
  // Clean pages
  // ---------------------------------------------------------------------------
  if (pagesClean.length > 0) {
    lines.push("## Clean Pages");
    lines.push("");
    lines.push(
      `${pagesClean.length} page${pagesClean.length > 1 ? "s" : ""} had no issues.`
    );
    lines.push("");
    for (const page of pagesClean) {
      lines.push(`- ✅ ${mdCode(page.url)}`);
    }
    lines.push("");
  }

  // ---------------------------------------------------------------------------
  // Footer
  // ---------------------------------------------------------------------------
  lines.push("---");
  lines.push("");
  lines.push(
    `*Generated by **seo\\-audit\\-cli** · ${safeBaseUrl} · ${new Date(report.finishedAt).toUTCString()}*`
  );

  return lines.join("\n");
}

export async function writeMarkdownReport(
  report: AuditReport,
  outPath: string
): Promise<void> {
  await writeFile(outPath, renderMarkdownReport(report), "utf-8");
}
