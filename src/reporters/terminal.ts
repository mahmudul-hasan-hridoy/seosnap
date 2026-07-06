import Table from "cli-table3";
import kleur from "kleur";
import type { AuditReport, Severity } from "../types/index.js";

function severityColor(severity: Severity, text: string): string {
  if (severity === "error") return kleur.red(text);
  if (severity === "warning") return kleur.yellow(text);
  return kleur.cyan(text);
}

function severityLabel(severity: Severity): string {
  if (severity === "error") return kleur.red("ERROR");
  if (severity === "warning") return kleur.yellow("WARN");
  return kleur.cyan("INFO");
}

function scoreColor(score: number): string {
  if (score >= 80) return kleur.green(String(score));
  if (score >= 50) return kleur.yellow(String(score));
  return kleur.red(String(score));
}

function printSummary(report: AuditReport): void {
  const summaryTable = new Table({ head: ["Metric", "Value"], style: { head: ["bold"] } });
  summaryTable.push(
    ["Errors", severityColor("error", String(report.summary.errors))],
    ["Warnings", severityColor("warning", String(report.summary.warnings))],
    ["Info", severityColor("info", String(report.summary.infos))],
    ["Pages failed to load", String(report.pagesFailed)],
    ["Broken links", String(report.brokenLinks.length)],
    ["Duplicate titles", String(report.duplicateTitles.length)],
    ["Duplicate meta descriptions", String(report.duplicateMetaDescriptions.length)],
    [
      "Avg. Lighthouse Performance",
      report.summary.avgPerformanceScore != null ? `${report.summary.avgPerformanceScore}/100` : "n/a",
    ],
    ["Avg. Lighthouse SEO", report.summary.avgSeoScore != null ? `${report.summary.avgSeoScore}/100` : "n/a"],
    ["Agent readiness score", scoreColor(report.agentReadiness.score) + "/100"]
  );
  console.log(summaryTable.toString());

  console.log("");
  console.log(kleur.bold("By category"));
  const catTable = new Table({ head: ["Category", "Errors", "Warnings", "Info"], style: { head: ["bold"] } });
  for (const [category, counts] of Object.entries(report.summary.byCategory)) {
    catTable.push([category, String(counts.errors), String(counts.warnings), String(counts.infos)]);
  }
  console.log(catTable.toString());
}

function printTechnical(report: AuditReport): void {
  console.log("");
  console.log(kleur.bold("Technical SEO"));
  const techTable = new Table({ head: ["Check", "Result"], style: { head: ["bold"] } });
  techTable.push(
    ["HTTPS", report.technical.https ? kleur.green("yes") : kleur.red("no")],
    [
      "robots.txt",
      report.technical.robotsTxt.found ? kleur.green(`found (${report.technical.robotsTxt.url})`) : kleur.yellow("not found"),
    ],
    ["robots.txt blocks root", report.technical.robotsTxt.disallowsRoot ? kleur.red("yes") : kleur.green("no")],
    [
      "sitemap.xml",
      report.technical.sitemap.found ? kleur.green(`found, ${report.technical.sitemap.urlCount} URLs`) : kleur.yellow("not found"),
    ],
    ["llms.txt", report.technical.llmsTxt.found ? kleur.green("found") : kleur.dim("not found")]
  );
  console.log(techTable.toString());

  console.log("");
  console.log(kleur.bold("AI Crawler Access"));
  const aiTable = new Table({ head: ["Agent", "Allowed"], style: { head: ["bold"] } });
  for (const rule of report.technical.aiCrawlers) {
    const label = rule.allowed === null ? kleur.dim("unknown") : rule.allowed ? kleur.green("yes") : kleur.red("no");
    aiTable.push([rule.agent, label]);
  }
  console.log(aiTable.toString());
}

function printSiteIssues(report: AuditReport): void {
  if (report.siteIssues.length === 0) return;
  console.log("");
  console.log(kleur.bold("Site-wide Issues"));
  for (const issue of report.siteIssues) {
    console.log(`  ${severityLabel(issue.severity)}  [${issue.category}]  ${issue.message}`);
    if (issue.fix) console.log(kleur.dim(`         Fix: ${issue.fix}`));
  }
}

function printDuplicates(report: AuditReport): void {
  if (report.duplicateTitles.length === 0 && report.duplicateMetaDescriptions.length === 0) return;
  console.log("");
  console.log(kleur.bold("Duplicate Content"));
  for (const group of report.duplicateTitles) {
    console.log(`  ${kleur.yellow("WARN")}  Duplicate title "${group.value}" on ${group.urls.length} pages:`);
    for (const url of group.urls.slice(0, 5)) console.log(`         - ${url}`);
    if (group.urls.length > 5) console.log(`         ...and ${group.urls.length - 5} more`);
  }
  for (const group of report.duplicateMetaDescriptions) {
    console.log(`  ${kleur.yellow("WARN")}  Duplicate meta description on ${group.urls.length} pages:`);
    for (const url of group.urls.slice(0, 5)) console.log(`         - ${url}`);
    if (group.urls.length > 5) console.log(`         ...and ${group.urls.length - 5} more`);
  }
}

function printPages(report: AuditReport): void {
  console.log("");
  console.log(kleur.bold("Pages"));
  for (const page of report.pages) {
    const statusText = page.statusCode ? `HTTP ${page.statusCode}` : "no response";
    const statusColored = page.statusCode && page.statusCode >= 400 ? kleur.red(statusText) : kleur.dim(statusText);
    console.log(`\n${kleur.underline(page.url)} ${statusColored}`);

    if (page.performance) {
      const p = page.performance;
      const perfLine = [
        p.performanceScore != null ? `perf ${p.performanceScore}` : null,
        p.seoScore != null ? `seo ${p.seoScore}` : null,
        p.lcpMs != null ? `LCP ${(p.lcpMs / 1000).toFixed(2)}s` : null,
        p.clsScore != null ? `CLS ${p.clsScore.toFixed(3)}` : null,
      ]
        .filter(Boolean)
        .join("  ");
      if (perfLine) console.log(kleur.dim(`  ${perfLine}`));
    }

    if (page.issues.length === 0) {
      console.log(kleur.green("  No issues found."));
      continue;
    }
    for (const issue of page.issues) {
      console.log(`  ${severityLabel(issue.severity)}  [${issue.category}]  ${issue.message}`);
      if (issue.fix) console.log(kleur.dim(`         Fix: ${issue.fix}`));
    }
  }
}

function printBrokenLinks(report: AuditReport): void {
  if (report.brokenLinks.length === 0) return;
  console.log("");
  console.log(kleur.bold("Broken Links"));
  const linkTable = new Table({ head: ["URL", "Status", "Found on"], style: { head: ["bold"] } });
  for (const link of report.brokenLinks) {
    linkTable.push([
      link.url,
      link.error ? kleur.red(link.error) : kleur.red(String(link.statusCode)),
      link.foundOnPages.slice(0, 2).join(", ") + (link.foundOnPages.length > 2 ? ` +${link.foundOnPages.length - 2} more` : ""),
    ]);
  }
  console.log(linkTable.toString());
}

/**
 * Full terminal report. In `quiet` mode, only the summary, technical
 * checks, and pages/links that actually have issues are printed — useful
 * for CI logs and large sites where a clean per-page dump is just noise.
 */
export function printReport(report: AuditReport, quiet = false): void {
  console.log("");
  console.log(kleur.bold(`seosnap — ${report.baseUrl}`));
  console.log(kleur.dim(`Crawled ${report.pagesCrawled} page(s) in ${(report.durationMs / 1000).toFixed(1)}s`));
  console.log("");

  printSummary(report);

  if (quiet) {
    const problemPages = { ...report, pages: report.pages.filter((p) => p.issues.length > 0) };
    printSiteIssues(report);
    printDuplicates(report);
    if (problemPages.pages.length > 0) printPages(problemPages);
    printBrokenLinks(report);
    console.log("");
    return;
  }

  printTechnical(report);
  printSiteIssues(report);
  printDuplicates(report);
  printPages(report);
  printBrokenLinks(report);
  console.log("");
}
