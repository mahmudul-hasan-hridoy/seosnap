import type { AuditReport, OutputFormat } from "../types/index.js";
import { renderMarkdownReport } from "./markdown.js";
import { renderTextReport } from "./text.js";
import { renderLlmReport } from "./llm.js";
import { renderXmlReport } from "./xml.js";

/**
 * Renders a report to any non-console string format. `console` is handled
 * separately by printReport() since it writes directly to stdout with
 * color/tables rather than producing a plain string.
 */
export function renderReport(
  report: AuditReport,
  format: Exclude<OutputFormat, "console" | "html">,
): string {
  switch (format) {
    case "json":
      return JSON.stringify(report, null, 2);
    case "markdown":
      return renderMarkdownReport(report);
    case "text":
      return renderTextReport(report);
    case "llm":
      return renderLlmReport(report);
    case "xml":
      return renderXmlReport(report);
  }
}

export const OUTPUT_FORMATS: OutputFormat[] = [
  "console",
  "json",
  "html",
  "markdown",
  "text",
  "llm",
  "xml",
];
