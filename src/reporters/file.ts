import { writeFile } from "node:fs/promises";
import type { AuditReport, Issue } from "../types/index.js";

export async function writeJsonReport(
  report: AuditReport,
  outPath: string,
): Promise<void> {
  await writeFile(outPath, JSON.stringify(report, null, 2), "utf-8");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function issueLiHtml(issue: Issue): string {
  const fixHtml = issue.fix
    ? `<div class="fix">Fix: ${escapeHtml(issue.fix)}</div>`
    : "";
  return `<li class="issue ${issue.severity}">
    <span class="badge ${issue.severity}">${issue.severity}</span>
    <span class="cat-badge">${escapeHtml(issue.category)}</span>
    ${escapeHtml(issue.message)}
    ${fixHtml}
  </li>`;
}

export async function writeHtmlReport(
  report: AuditReport,
  outPath: string,
): Promise<void> {
  const rows = report.pages
    .map((page) => {
      const issuesHtml = page.issues.map(issueLiHtml).join("");
      const perf = page.performance;
      const perfHtml = perf
        ? `<div class="perf">Performance: ${perf.performanceScore ?? "n/a"} · SEO: ${perf.seoScore ?? "n/a"} · LCP: ${
            perf.lcpMs != null ? (perf.lcpMs / 1000).toFixed(2) + "s" : "n/a"
          } · CLS: ${perf.clsScore != null ? perf.clsScore.toFixed(3) : "n/a"}</div>`
        : "";
      return `
        <section class="page">
          <h3><a href="${escapeHtml(page.url)}" target="_blank" rel="noopener">${escapeHtml(page.url)}</a></h3>
          <div class="meta">Status: ${page.statusCode ?? "no response"} · Depth: ${page.depth}</div>
          ${perfHtml}
          ${issuesHtml ? `<ul class="issues">${issuesHtml}</ul>` : '<p class="ok">No issues found.</p>'}
        </section>`;
    })
    .join("\n");

  const brokenLinksHtml = report.brokenLinks.length
    ? `<table class="broken">
        <thead><tr><th>URL</th><th>Status</th><th>Found on</th></tr></thead>
        <tbody>
          ${report.brokenLinks
            .map(
              (link) =>
                `<tr><td>${escapeHtml(link.url)}</td><td>${link.error ? escapeHtml(link.error) : link.statusCode}</td><td>${link.foundOnPages
                  .slice(0, 3)
                  .map(escapeHtml)
                  .join("<br>")}</td></tr>`,
            )
            .join("\n")}
        </tbody>
      </table>`
    : "<p>None found.</p>";

  const aiCrawlerHtml = `<table class="broken">
      <thead><tr><th>Agent</th><th>Allowed</th></tr></thead>
      <tbody>
        ${report.technical.aiCrawlers
          .map(
            (rule) =>
              `<tr><td>${escapeHtml(rule.agent)}</td><td>${rule.allowed === null ? "unknown" : rule.allowed ? "yes" : "no"}</td></tr>`,
          )
          .join("\n")}
      </tbody>
    </table>`;

  const siteIssuesHtml =
    report.siteIssues.length > 0
      ? `<ul class="issues">${report.siteIssues.map(issueLiHtml).join("")}</ul>`
      : "<p>None found.</p>";

  function duplicateGroupHtml(groups: typeof report.duplicateTitles): string {
    if (groups.length === 0) return "<p>None found.</p>";
    return groups
      .map(
        (group) =>
          `<div class="dup"><strong>${escapeHtml(group.value || "(empty)")}</strong> — ${group.urls.length} pages<ul>${group.urls
            .map((u) => `<li>${escapeHtml(u)}</li>`)
            .join("")}</ul></div>`,
      )
      .join("\n");
  }

  const catRows = Object.entries(report.summary.byCategory)
    .map(
      ([category, counts]) =>
        `<tr><td>${escapeHtml(category)}</td><td>${counts.errors}</td><td>${counts.warnings}</td><td>${counts.infos}</td></tr>`,
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>seosnap audit — ${escapeHtml(report.baseUrl)}</title>
<style>
  :root { color-scheme: light dark; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 960px; margin: 40px auto; padding: 0 20px; line-height: 1.5; }
  h1 { margin-bottom: 4px; }
  .subtitle { color: #666; margin-top: 0; }
  .summary { display: flex; gap: 16px; flex-wrap: wrap; margin: 24px 0; }
  .summary .card { border: 1px solid #ddd; border-radius: 8px; padding: 12px 16px; min-width: 120px; }
  .summary .card .num { font-size: 28px; font-weight: 700; }
  .summary .card .label { font-size: 13px; color: #666; }
  section.page { border: 1px solid #ddd; border-radius: 8px; padding: 16px; margin-bottom: 16px; }
  section.page h3 { margin: 0 0 4px 0; font-size: 15px; word-break: break-all; }
  .meta { color: #666; font-size: 13px; margin-bottom: 8px; }
  .perf { font-size: 13px; color: #444; margin-bottom: 8px; }
  ul.issues { list-style: none; padding: 0; margin: 0; }
  li.issue { padding: 6px 0; font-size: 14px; border-bottom: 1px solid #eee; }
  li.issue:last-child { border-bottom: none; }
  .fix { font-size: 12.5px; color: #444; margin-top: 2px; margin-left: 2px; }
  .badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 6px; border-radius: 4px; margin-right: 6px; text-transform: uppercase; }
  .badge.error { background: #fde2e2; color: #b00020; }
  .badge.warning { background: #fff4d6; color: #8a6d00; }
  .badge.info { background: #e0f2fe; color: #075985; }
  .cat-badge { display: inline-block; font-size: 11px; padding: 2px 6px; border-radius: 4px; margin-right: 6px; background: #eee; color: #444; }
  p.ok { color: #16803c; font-size: 14px; }
  table.broken { width: 100%; border-collapse: collapse; margin-top: 12px; }
  table.broken th, table.broken td { border: 1px solid #ddd; padding: 8px; font-size: 13px; text-align: left; word-break: break-all; }
  .dup { border: 1px solid #ddd; border-radius: 8px; padding: 10px 14px; margin-bottom: 10px; font-size: 13px; }
  .dup ul { margin: 6px 0 0 0; padding-left: 18px; }
</style>
</head>
<body>
  <h1>seosnap audit</h1>
  <p class="subtitle">${escapeHtml(report.baseUrl)} · generated ${escapeHtml(report.finishedAt)}</p>

  <div class="summary">
    <div class="card"><div class="num">${report.pagesCrawled}</div><div class="label">Pages crawled</div></div>
    <div class="card"><div class="num">${report.summary.errors}</div><div class="label">Errors</div></div>
    <div class="card"><div class="num">${report.summary.warnings}</div><div class="label">Warnings</div></div>
    <div class="card"><div class="num">${report.brokenLinks.length}</div><div class="label">Broken links</div></div>
    <div class="card"><div class="num">${report.summary.avgPerformanceScore ?? "n/a"}</div><div class="label">Avg. Performance</div></div>
    <div class="card"><div class="num">${report.summary.avgSeoScore ?? "n/a"}</div><div class="label">Avg. SEO score</div></div>
    <div class="card"><div class="num">${report.agentReadiness.score}</div><div class="label">Agent readiness</div></div>
  </div>

  <h2>By category</h2>
  <table class="broken">
    <thead><tr><th>Category</th><th>Errors</th><th>Warnings</th><th>Info</th></tr></thead>
    <tbody>${catRows}</tbody>
  </table>

  <h2>Technical SEO</h2>
  <ul>
    <li>HTTPS: ${report.technical.https ? "yes" : "no"}</li>
    <li>robots.txt: ${report.technical.robotsTxt.found ? `found (${escapeHtml(report.technical.robotsTxt.url)})` : "not found"}</li>
    <li>sitemap.xml: ${report.technical.sitemap.found ? `found, ${report.technical.sitemap.urlCount} URLs` : "not found"}</li>
    <li>llms.txt: ${report.technical.llmsTxt.found ? "found" : "not found"}</li>
  </ul>

  <h2>AI Crawler Access</h2>
  ${aiCrawlerHtml}

  <h2>Site-wide Issues</h2>
  ${siteIssuesHtml}

  <h2>Duplicate Titles</h2>
  ${duplicateGroupHtml(report.duplicateTitles)}

  <h2>Duplicate Meta Descriptions</h2>
  ${duplicateGroupHtml(report.duplicateMetaDescriptions)}

  <h2>Broken Links</h2>
  ${brokenLinksHtml}

  <h2>Pages</h2>
  ${rows}
</body>
</html>`;

  await writeFile(outPath, html, "utf-8");
}
