import { Builder } from "xml2js";
import type { AuditReport } from "../types/index.js";

/**
 * Verbose, fully-structured XML representation of the report — every
 * field is a named element rather than a compact delimited line, which is
 * what makes this larger than the `llm` format but easier for XML-based
 * enterprise tooling (XSLT, schema validation, legacy ETL) to consume.
 */
export function renderXmlReport(report: AuditReport): string {
  const obj = {
    audit: {
      $: { baseUrl: report.baseUrl, generatedAt: report.finishedAt },
      summary: {
        pagesCrawled: report.pagesCrawled,
        pagesFailed: report.pagesFailed,
        durationMs: report.durationMs,
        errors: report.summary.errors,
        warnings: report.summary.warnings,
        infos: report.summary.infos,
        avgPerformanceScore: report.summary.avgPerformanceScore ?? "",
        avgSeoScore: report.summary.avgSeoScore ?? "",
        agentReadinessScore: report.agentReadiness.score,
        byCategory: {
          category: Object.entries(report.summary.byCategory).map(([name, counts]) => ({
            $: { name },
            errors: counts.errors,
            warnings: counts.warnings,
            infos: counts.infos,
          })),
        },
      },
      technical: {
        https: report.technical.https,
        robotsTxt: {
          $: { found: String(report.technical.robotsTxt.found) },
          url: report.technical.robotsTxt.url,
          disallowsRoot: report.technical.robotsTxt.disallowsRoot,
        },
        sitemap: {
          $: { found: String(report.technical.sitemap.found) },
          url: report.technical.sitemap.url ?? "",
          urlCount: report.technical.sitemap.urlCount,
        },
        llmsTxt: { $: { found: String(report.technical.llmsTxt.found) } },
        aiCrawlers: {
          crawler: report.technical.aiCrawlers.map((c) => ({
            $: { agent: c.agent, allowed: String(c.allowed) },
          })),
        },
      },
      security: {
        tlsValid: String(report.security.tlsValid),
        exposedPaths: {
          path: report.security.exposedPaths.map((p) => ({
            $: { value: p.path, exposed: String(p.exposed), statusCode: String(p.statusCode ?? "") },
          })),
        },
      },
      siteIssues: {
        issue: report.siteIssues.map((issue) => ({
          $: { severity: issue.severity, category: issue.category, code: issue.code },
          message: issue.message,
          fix: issue.fix ?? "",
        })),
      },
      brokenLinks: {
        link: report.brokenLinks.map((link) => ({
          $: { url: link.url, statusCode: String(link.statusCode ?? ""), error: link.error ?? "" },
          foundOn: { page: link.foundOnPages },
        })),
      },
      duplicateTitles: {
        group: report.duplicateTitles.map((g) => ({
          $: { value: g.value },
          url: g.urls,
        })),
      },
      pages: {
        page: report.pages.map((page) => ({
          $: { url: page.url, statusCode: String(page.statusCode ?? ""), depth: String(page.depth) },
          title: page.onPage?.title ?? "",
          issues: {
            issue: page.issues.map((issue) => ({
              $: { severity: issue.severity, category: issue.category, code: issue.code },
              message: issue.message,
              fix: issue.fix ?? "",
            })),
          },
        })),
      },
    },
  };

  const builder = new Builder({ rootName: "seosnap-report", xmldec: { version: "1.0", encoding: "UTF-8" } });
  return builder.buildObject(obj);
}
