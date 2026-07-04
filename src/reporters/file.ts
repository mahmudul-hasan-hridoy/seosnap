import { writeFile } from "node:fs/promises";
import type { AuditReport } from "../types/index.js";

export async function writeJsonReport(report: AuditReport, outPath: string): Promise<void> {
  await writeFile(outPath, JSON.stringify(report, null, 2), "utf-8");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Return just the path+query portion of a URL for compact display. */
function shortPath(url: string): string {
  try {
    const u = new URL(url);
    const path = (u.pathname + u.search).replace(/\/$/, "") || "/";
    return path;
  } catch {
    return url;
  }
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
  } catch {
    return iso;
  }
}

// ---------------------------------------------------------------------------
// HTML reporter
// ---------------------------------------------------------------------------

export async function writeHtmlReport(report: AuditReport, outPath: string): Promise<void> {
  const generated = fmtDate(report.finishedAt);
  const tech = report.technical;

  // --- Per-page blocks ---
  const pagesHtml = report.pages
    .map((page) => {
      const errors = page.issues.filter((i) => i.severity === "error");
      const warnings = page.issues.filter((i) => i.severity === "warning");
      const infos = page.issues.filter((i) => i.severity === "info");
      const hasIssues = page.issues.length > 0;

      const statusColor =
        !page.statusCode
          ? "text-gray-400"
          : page.statusCode >= 400
          ? "text-red-600 dark:text-red-400 font-semibold"
          : page.statusCode >= 300
          ? "text-amber-500 dark:text-amber-400"
          : "text-emerald-600 dark:text-emerald-400";

      const issuesHtml = page.issues
        .map((issue) => {
          const [bg, text, icon] =
            issue.severity === "error"
              ? [
                  "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800",
                  "text-red-800 dark:text-red-300",
                  `<span class="inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-bold bg-red-600 text-white shrink-0">✕</span>`,
                ]
              : issue.severity === "warning"
              ? [
                  "bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800",
                  "text-amber-800 dark:text-amber-300",
                  `<span class="inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-bold bg-amber-500 text-white shrink-0">!</span>`,
                ]
              : [
                  "bg-sky-50 border-sky-200 dark:bg-sky-900/20 dark:border-sky-800",
                  "text-sky-800 dark:text-sky-300",
                  `<span class="inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-bold bg-sky-500 text-white shrink-0">i</span>`,
                ];
          return `<div class="flex items-start gap-2.5 px-3 py-2.5 rounded-lg border ${bg} text-sm ${text}">${icon}<span>${escapeHtml(issue.message)}</span></div>`;
        })
        .join("\n");

      const badgesHtml = [
        errors.length
          ? `<span class="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-900/30 px-2 py-0.5 rounded-full">✕ ${errors.length}</span>`
          : "",
        warnings.length
          ? `<span class="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 rounded-full">! ${warnings.length}</span>`
          : "",
        infos.length
          ? `<span class="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/30 px-2 py-0.5 rounded-full">i ${infos.length}</span>`
          : "",
        !hasIssues
          ? `<span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">✓ Clean</span>`
          : "",
      ]
        .filter(Boolean)
        .join(" ");

      const metaItems = [
        `Depth ${page.depth}`,
        page.loadTimeMs != null ? `${page.loadTimeMs} ms` : null,
        page.contentType ? escapeHtml(page.contentType.split(";")[0]) : null,
        page.onPage?.wordCount ? `${page.onPage.wordCount} words` : null,
        page.redirectedTo ? `→ ${escapeHtml(page.redirectedTo)}` : null,
      ]
        .filter(Boolean)
        .join(" · ");

      const perfHtml = page.performance
        ? `<div class="flex flex-wrap gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400 font-mono">
            ${page.performance.performanceScore != null ? `<span>Perf <b class="text-gray-700 dark:text-gray-200">${page.performance.performanceScore}</b>/100</span>` : ""}
            ${page.performance.seoScore != null ? `<span>SEO <b class="text-gray-700 dark:text-gray-200">${page.performance.seoScore}</b>/100</span>` : ""}
            ${page.performance.lcpMs != null ? `<span>LCP <b class="text-gray-700 dark:text-gray-200">${(page.performance.lcpMs / 1000).toFixed(2)}s</b></span>` : ""}
            ${page.performance.clsScore != null ? `<span>CLS <b class="text-gray-700 dark:text-gray-200">${page.performance.clsScore.toFixed(3)}</b></span>` : ""}
            ${page.performance.ttfbMs != null ? `<span>TTFB <b class="text-gray-700 dark:text-gray-200">${page.performance.ttfbMs}ms</b></span>` : ""}
          </div>`
        : "";

      return `
      <details class="group bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden" ${hasIssues ? "open" : ""}>
        <summary class="flex items-center gap-3 px-5 py-3.5 cursor-pointer select-none hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
          <span class="font-mono text-xs shrink-0 w-10 text-right ${statusColor}">${page.statusCode ?? "ERR"}</span>
          <a href="${escapeHtml(page.url)}" target="_blank" rel="noopener"
             class="flex-1 text-sm text-blue-600 dark:text-blue-400 hover:underline truncate font-medium"
             title="${escapeHtml(page.url)}"
             onclick="event.stopPropagation()">${escapeHtml(shortPath(page.url))}</a>
          <div class="flex items-center gap-1.5 shrink-0">${badgesHtml}</div>
          <svg class="w-4 h-4 text-gray-400 transition-transform duration-150 group-open:rotate-180 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
          </svg>
        </summary>
        <div class="border-t border-gray-100 dark:border-gray-700 px-5 pb-4 pt-3 space-y-2">
          <p class="text-xs text-gray-400 dark:text-gray-500 font-mono">${metaItems}</p>
          ${perfHtml}
          ${hasIssues ? `<div class="space-y-1.5 pt-1">${issuesHtml}</div>` : `<p class="text-sm text-emerald-600 dark:text-emerald-400 pt-1">✓ No issues found.</p>`}
        </div>
      </details>`;
    })
    .join("\n");

  // --- Broken links ---
  const brokenLinksHtml =
    report.brokenLinks.length === 0
      ? `<p class="text-sm text-emerald-600 dark:text-emerald-400 py-5 text-center">✓ No broken links found.</p>`
      : `<div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
                <th class="text-left py-2.5 px-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">URL</th>
                <th class="text-left py-2.5 px-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Status</th>
                <th class="text-left py-2.5 px-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Found on</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-700">
              ${report.brokenLinks
                .map(
                  (link) => `
              <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                <td class="py-3 px-4 font-mono text-xs text-gray-700 dark:text-gray-300 break-all max-w-xs">
                  <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener" class="hover:underline text-blue-600 dark:text-blue-400">${escapeHtml(link.url)}</a>
                </td>
                <td class="py-3 px-4 whitespace-nowrap">
                  <span class="inline-block bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-semibold px-2.5 py-1 rounded-full">
                    ${link.error ? escapeHtml(link.error) : `HTTP ${link.statusCode}`}
                  </span>
                </td>
                <td class="py-3 px-4 text-xs text-gray-500 dark:text-gray-400">
                  ${link.foundOnPages
                    .slice(0, 3)
                    .map((p) => `<div class="truncate max-w-[200px] font-mono" title="${escapeHtml(p)}">${escapeHtml(shortPath(p))}</div>`)
                    .join("")}
                  ${link.foundOnPages.length > 3 ? `<div class="text-gray-400">+${link.foundOnPages.length - 3} more</div>` : ""}
                </td>
              </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`;

  // --- AI crawlers ---
  const aiCrawlersHtml = report.technical.aiCrawlers
    .map((rule) => {
      const [bg, iconClass, icon] =
        rule.allowed === null
          ? ["bg-gray-100 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400", "", "?"]
          : rule.allowed
          ? ["bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300", "text-emerald-600 dark:text-emerald-400", "✓"]
          : ["bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300", "text-red-600 dark:text-red-400", "✕"];
      return `<div class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border ${bg}">
          <span class="font-bold text-sm ${iconClass}">${icon}</span>
          <span class="text-sm font-medium">${escapeHtml(rule.agent)}</span>
        </div>`;
    })
    .join("\n");

  // --- Duplicate groups ---
  function dupGroupHtml(groups: typeof report.duplicateTitles, label: string): string {
    if (groups.length === 0)
      return `<p class="text-sm text-emerald-600 dark:text-emerald-400 py-4">✓ No duplicate ${label.toLowerCase()} found.</p>`;
    return groups
      .map(
        (g) => `
      <div class="border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10 rounded-lg p-4">
        <p class="text-sm font-medium text-gray-700 dark:text-gray-300 break-words">"${escapeHtml(g.value || "(empty)")}"
          <span class="text-xs text-gray-400 font-normal ml-1">— ${g.urls.length} pages</span></p>
        <ul class="mt-2 space-y-0.5">
          ${g.urls.map((u) => `<li class="text-xs font-mono text-gray-500 dark:text-gray-400 truncate">${escapeHtml(u)}</li>`).join("")}
        </ul>
      </div>`
      )
      .join("\n");
  }

  // --- Technical SEO row helper ---
  function techRow(label: string, ok: boolean, detail: string): string {
    return `<tr class="border-b border-gray-100 dark:border-gray-700 last:border-0">
      <td class="py-3 px-5 text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">${label}</td>
      <td class="py-3 px-3 text-center">
        <span class="${ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500 dark:text-red-400"} font-bold text-base">${ok ? "✓" : "✕"}</span>
      </td>
      <td class="py-3 px-5 text-sm text-gray-700 dark:text-gray-300">${detail}</td>
    </tr>`;
  }

  // --- Score card helper ---
  function card(value: string | number, label: string, accent: string): string {
    return `<div class="bg-white dark:bg-gray-800 rounded-xl border ${accent} p-4 sm:p-5 text-center shadow-sm">
      <div class="text-2xl sm:text-3xl font-bold ${accent.includes("red") ? "text-red-600 dark:text-red-400" : accent.includes("amber") ? "text-amber-600 dark:text-amber-400" : accent.includes("sky") ? "text-sky-600 dark:text-sky-400" : "text-gray-900 dark:text-white"}">${value}</div>
      <div class="text-xs text-gray-500 dark:text-gray-400 mt-1 font-medium">${label}</div>
    </div>`;
  }

  // Compute summary section counts
  const errorCard = report.summary.errors > 0
    ? card(report.summary.errors, "Errors", "border-red-300 dark:border-red-700")
    : card(0, "Errors", "border-gray-200 dark:border-gray-700");
  const warnCard = report.summary.warnings > 0
    ? card(report.summary.warnings, "Warnings", "border-amber-300 dark:border-amber-700")
    : card(0, "Warnings", "border-gray-200 dark:border-gray-700");
  const infoCard = card(report.summary.infos, "Info", "border-sky-200 dark:border-sky-800");
  const brokenCard = report.brokenLinks.length > 0
    ? card(report.brokenLinks.length, "Broken links", "border-red-300 dark:border-red-700")
    : card(0, "Broken links", "border-gray-200 dark:border-gray-700");
  const pagesCard = card(report.pagesCrawled, "Pages crawled", "border-gray-200 dark:border-gray-700");
  const failedCard = report.pagesFailed > 0
    ? card(report.pagesFailed, "Pages failed", "border-red-300 dark:border-red-700")
    : card(0, "Pages failed", "border-gray-200 dark:border-gray-700");

  const avgPerfCard = report.summary.avgPerformanceScore != null
    ? card(report.summary.avgPerformanceScore, "Avg. Performance", "border-gray-200 dark:border-gray-700")
    : "";
  const avgSeoCard = report.summary.avgSeoScore != null
    ? card(report.summary.avgSeoScore, "Avg. SEO Score", "border-gray-200 dark:border-gray-700")
    : "";

  const pagesWithErrors = report.pages.filter((p) => p.issues.some((i) => i.severity === "error")).length;
  const pagesClean = report.pages.filter((p) => p.issues.length === 0).length;

  const html = `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SEO Audit — ${escapeHtml(report.baseUrl)}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>tailwind.config = { darkMode: 'media' }</script>
  <style>
    details > summary { list-style: none; }
    details > summary::-webkit-details-marker { display: none; }
  </style>
</head>
<body class="bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 min-h-screen antialiased">

  <!-- ── Header ──────────────────────────────────────────────────────── -->
  <header class="sticky top-0 z-20 bg-white/90 dark:bg-gray-900/90 backdrop-blur border-b border-gray-200 dark:border-gray-700 shadow-sm">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
      <div class="flex items-center gap-3 min-w-0">
        <svg class="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
        </svg>
        <div class="min-w-0">
          <p class="text-sm font-bold text-gray-900 dark:text-white leading-tight">SEO Audit</p>
          <a href="${escapeHtml(report.baseUrl)}" target="_blank" rel="noopener"
             class="text-xs text-blue-600 dark:text-blue-400 hover:underline truncate block max-w-[260px] sm:max-w-none">
            ${escapeHtml(report.baseUrl)}
          </a>
        </div>
      </div>
      <div class="text-right shrink-0">
        <p class="text-xs text-gray-500 dark:text-gray-400">${escapeHtml(generated)}</p>
        <p class="text-xs text-gray-400 dark:text-gray-500">${report.pagesCrawled} pages · ${(report.durationMs / 1000).toFixed(1)}s</p>
      </div>
    </div>
  </header>

  <main class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">

    <!-- ── Summary cards ────────────────────────────────────────────── -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-${avgPerfCard ? "8" : "6"} gap-3">
      ${pagesCard}
      ${errorCard}
      ${warnCard}
      ${infoCard}
      ${brokenCard}
      ${failedCard}
      ${avgPerfCard}
      ${avgSeoCard}
    </div>

    <!-- ── Technical SEO ─────────────────────────────────────────────── -->
    <section>
      <h2 class="text-sm font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Technical SEO</h2>
      <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        <table class="w-full">
          <thead>
            <tr class="border-b border-gray-100 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-700/50">
              <th class="text-left py-2.5 px-5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Check</th>
              <th class="py-2.5 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide text-center">Pass</th>
              <th class="text-left py-2.5 px-5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Detail</th>
            </tr>
          </thead>
          <tbody>
            ${techRow("HTTPS", tech.https, tech.https ? "Served over HTTPS" : "Site is not using HTTPS")}
            ${techRow(
              "robots.txt",
              tech.robotsTxt.found,
              tech.robotsTxt.found
                ? `<a href="${escapeHtml(tech.robotsTxt.url)}" target="_blank" rel="noopener" class="text-blue-600 dark:text-blue-400 hover:underline font-mono text-xs">${escapeHtml(tech.robotsTxt.url)}</a>`
                : "Not found at <code class='font-mono text-xs'>/robots.txt</code>"
            )}
            ${techRow(
              "Sitemap",
              tech.sitemap.found,
              tech.sitemap.found
                ? `${tech.sitemap.urlCount} URL${tech.sitemap.urlCount !== 1 ? "s" : ""} in sitemap`
                : "No sitemap.xml found"
            )}
            ${techRow(
              "llms.txt",
              tech.llmsTxt.found,
              tech.llmsTxt.found
                ? `<a href="${escapeHtml(tech.llmsTxt.url)}" target="_blank" rel="noopener" class="text-blue-600 dark:text-blue-400 hover:underline font-mono text-xs">${escapeHtml(tech.llmsTxt.url)}</a>`
                : "Not found at <code class='font-mono text-xs'>/llms.txt</code>"
            )}
            ${techRow(
              "Robots blocks root",
              !tech.robotsTxt.disallowsRoot,
              tech.robotsTxt.disallowsRoot
                ? "⚠ robots.txt is blocking the root URL from crawling"
                : "Root URL is not blocked by robots.txt"
            )}
          </tbody>
        </table>
      </div>
    </section>

    <!-- ── AI Crawler Access ──────────────────────────────────────────── -->
    <section>
      <h2 class="text-sm font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">AI Crawler Access</h2>
      <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
          ${aiCrawlersHtml}
        </div>
      </div>
    </section>

    ${
      report.duplicateTitles.length > 0 || report.duplicateMetaDescriptions.length > 0
        ? `<!-- ── Duplicate Content ──────────────────────────────────────────── -->
    <section>
      <h2 class="text-sm font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Duplicate Content</h2>
      <div class="grid sm:grid-cols-2 gap-4">
        <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Duplicate Titles
            ${report.duplicateTitles.length > 0 ? `<span class="ml-1 text-xs font-medium text-amber-600 dark:text-amber-400">(${report.duplicateTitles.length})</span>` : ""}
          </h3>
          <div class="space-y-2">${dupGroupHtml(report.duplicateTitles, "Titles")}</div>
        </div>
        <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
          <h3 class="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Duplicate Meta Descriptions
            ${report.duplicateMetaDescriptions.length > 0 ? `<span class="ml-1 text-xs font-medium text-amber-600 dark:text-amber-400">(${report.duplicateMetaDescriptions.length})</span>` : ""}
          </h3>
          <div class="space-y-2">${dupGroupHtml(report.duplicateMetaDescriptions, "Meta Descriptions")}</div>
        </div>
      </div>
    </section>`
        : ""
    }

    ${
      report.brokenLinks.length > 0
        ? `<!-- ── Broken Links ───────────────────────────────────────────────── -->
    <section>
      <h2 class="text-sm font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
        Broken Links <span class="normal-case text-red-500 ml-1">(${report.brokenLinks.length})</span>
      </h2>
      <div class="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        ${brokenLinksHtml}
      </div>
    </section>`
        : ""
    }

    <!-- ── Pages ──────────────────────────────────────────────────────── -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-sm font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500">
          Pages <span class="normal-case text-gray-500 font-normal text-xs ml-1">(${report.pages.length})</span>
        </h2>
        <div class="flex items-center gap-3 text-xs">
          ${pagesWithErrors > 0 ? `<span class="text-red-500 font-medium">${pagesWithErrors} with errors</span>` : ""}
          ${pagesClean > 0 ? `<span class="text-emerald-600 dark:text-emerald-400 font-medium">${pagesClean} clean</span>` : ""}
        </div>
      </div>
      <div class="space-y-2">
        ${pagesHtml}
      </div>
    </section>

  </main>

  <!-- ── Footer ──────────────────────────────────────────────────────── -->
  <footer class="max-w-6xl mx-auto px-4 sm:px-6 py-6 border-t border-gray-200 dark:border-gray-700 mt-4">
    <p class="text-xs text-center text-gray-400 dark:text-gray-500">
      Generated by <span class="font-semibold">seo-audit-cli</span> ·
      <a href="${escapeHtml(report.baseUrl)}" target="_blank" rel="noopener" class="hover:underline">${escapeHtml(report.baseUrl)}</a> ·
      ${escapeHtml(generated)}
    </p>
  </footer>

</body>
</html>`;

  await writeFile(outPath, html, "utf-8");
}
