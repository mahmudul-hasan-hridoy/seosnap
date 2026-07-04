#!/usr/bin/env node
import { Command } from "commander";
import ora from "ora";
import kleur from "kleur";
import { resolve } from "node:path";
import { runAudit } from "./audit.js";
import { printReport } from "./reporters/terminal.js";
import { writeJsonReport, writeHtmlReport } from "./reporters/file.js";
import { writeMarkdownReport } from "./reporters/markdown.js";
import { printGithubActionsAnnotations, isRunningInGithubActions } from "./reporters/githubActions.js";
import { DEFAULT_CONFIG, findConfigFile, loadConfigFile, mergeConfig, writeDefaultConfigFile } from "./config.js";
import type { AuditConfig, CrawlMode, Severity } from "./types/index.js";

const SEVERITY_RANK: Record<Severity | "none", number> = { none: 0, info: 1, warning: 2, error: 3 };

const program = new Command();

program
  .name("seo-audit")
  .description("Crawl a website and audit it for on-page, technical, link, and performance SEO issues.")
  .version("0.2.0");

program
  .command("init")
  .description("Create a seoaudit.config.json file with sensible defaults in the current directory")
  .option("-f, --force", "Overwrite an existing config file")
  .action(async (opts) => {
    const path = resolve(process.cwd(), "seoaudit.config.json");
    const existing = await findConfigFile();
    if (existing && !opts.force) {
      console.error(kleur.yellow(`A config file already exists at ${existing}. Use --force to overwrite.`));
      process.exitCode = 1;
      return;
    }
    await writeDefaultConfigFile(path);
    console.log(kleur.green(`Created ${path}`));
  });

program
  .argument("[url]", "The URL to audit (e.g. https://example.com)")
  .option("-d, --depth <number>", "Maximum crawl depth from the starting URL")
  .option("-p, --pages <number>", "Maximum number of pages to crawl")
  .option("-c, --concurrency <number>", "Number of pages to fetch in parallel")
  .option("--timeout <ms>", "Per-request timeout in milliseconds")
  .option("--retries <number>", "Max retries for failed/5xx/429 requests")
  .option("--delay <ms>", "Delay between requests, per concurrency slot (politeness rate limit)")
  .option("--mode <mode>", "Crawl mode: 'links' (follow <a> tags) or 'sitemap' (audit sitemap.xml URLs)")
  .option("--no-robots", "Ignore robots.txt disallow rules while crawling")
  .option("--no-lighthouse", "Skip Lighthouse performance audits (much faster)")
  .option("--external-links", "Also validate external (off-site) links, not just internal ones")
  .option("--fail-on <severity>", "Exit non-zero if issues at or above this severity are found: error, warning, info, none")
  .option("-q, --quiet", "Only print summary, technical checks, and pages/links that have issues")
  .option("--json <path>", "Write a full JSON report to this path")
  .option("--html <path>", "Write an HTML report to this path")
  .option("--markdown <path>", "Write a Markdown report to this path (handy for CI job summaries)")
  .option("--github-annotations", "Emit GitHub Actions ::error::/::warning:: workflow commands for each issue")
  .option("--config <path>", "Path to a config file (defaults to seoaudit.config.json / .seoauditrc.json in cwd)")
  .option("--user-agent <ua>", "Custom User-Agent string")
  .action(async (url: string | undefined, opts) => {
    if (!url) {
      program.help();
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(url);
    } catch {
      console.error(kleur.red(`Invalid URL: ${url}`));
      process.exitCode = 1;
      return;
    }
    if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") {
      console.error(kleur.red(`Unsupported protocol: ${targetUrl.protocol} (use http or https)`));
      process.exitCode = 1;
      return;
    }

    let fileConfig = {};
    const configPath = opts.config ?? (await findConfigFile());
    if (configPath) {
      try {
        fileConfig = await loadConfigFile(configPath);
      } catch (err) {
        console.error(kleur.red(err instanceof Error ? err.message : String(err)));
        process.exitCode = 1;
        return;
      }
    }

    const cliOverrides: Partial<AuditConfig> = {};
    if (opts.depth !== undefined) cliOverrides.maxDepth = Number(opts.depth);
    if (opts.pages !== undefined) cliOverrides.maxPages = Number(opts.pages);
    if (opts.concurrency !== undefined) cliOverrides.concurrency = Number(opts.concurrency);
    if (opts.timeout !== undefined) cliOverrides.timeoutMs = Number(opts.timeout);
    if (opts.retries !== undefined) cliOverrides.maxRetries = Number(opts.retries);
    if (opts.delay !== undefined) cliOverrides.requestDelayMs = Number(opts.delay);
    if (opts.mode !== undefined) cliOverrides.mode = opts.mode as CrawlMode;
    if (opts.robots === false) cliOverrides.respectRobots = false;
    if (opts.lighthouse === false) cliOverrides.runLighthouse = false;
    if (opts.externalLinks) cliOverrides.includeExternalLinkCheck = true;
    if (opts.failOn !== undefined) cliOverrides.failOn = opts.failOn as Severity | "none";
    if (opts.quiet) cliOverrides.quiet = true;
    if (opts.userAgent !== undefined) cliOverrides.userAgent = opts.userAgent;
    if (opts.json !== undefined) cliOverrides.json = opts.json;
    if (opts.html !== undefined) cliOverrides.html = opts.html;
    if (opts.markdown !== undefined) cliOverrides.markdown = opts.markdown;

    const config = mergeConfig(DEFAULT_CONFIG, fileConfig, cliOverrides);

    const numericFields: Array<[string, number]> = [
      ["--depth", config.maxDepth],
      ["--pages", config.maxPages],
      ["--concurrency", config.concurrency],
      ["--timeout", config.timeoutMs],
      ["--retries", config.maxRetries],
      ["--delay", config.requestDelayMs],
    ];
    for (const [flag, value] of numericFields) {
      if (Number.isNaN(value) || value < 0) {
        console.error(kleur.red(`${flag} must be a non-negative number.`));
        process.exitCode = 1;
        return;
      }
    }
    if (config.mode !== "links" && config.mode !== "sitemap") {
      console.error(kleur.red(`--mode must be "links" or "sitemap", got "${config.mode}".`));
      process.exitCode = 1;
      return;
    }
    if (!(config.failOn in SEVERITY_RANK)) {
      console.error(kleur.red(`--fail-on must be one of: error, warning, info, none.`));
      process.exitCode = 1;
      return;
    }

    const abortController = new AbortController();
    let interrupted = false;
    const onSigint = () => {
      if (interrupted) {
        // Second Ctrl+C: force-exit immediately.
        process.exit(130);
      }
      interrupted = true;
      console.log(kleur.yellow("\nCancelling — finishing in-flight requests. Press Ctrl+C again to force quit."));
      abortController.abort();
    };
    process.on("SIGINT", onSigint);

    const spinner = config.quiet ? null : ora(`Starting crawl of ${targetUrl.toString()}`).start();

    const crawlOptions = {
      baseUrl: targetUrl.toString(),
      maxDepth: config.maxDepth,
      maxPages: config.maxPages,
      concurrency: config.concurrency,
      userAgent: config.userAgent,
      respectRobots: config.respectRobots,
      timeoutMs: config.timeoutMs,
      runLighthouse: config.runLighthouse,
      includeExternalLinkCheck: config.includeExternalLinkCheck,
      mode: config.mode,
      maxRetries: config.maxRetries,
      requestDelayMs: config.requestDelayMs,
      signal: abortController.signal,
    };

    try {
      const report = await runAudit(crawlOptions, (visited, total, currentUrl) => {
        if (spinner) spinner.text = `Crawling (${visited}/${total}): ${currentUrl}`;
      });

      if (spinner) {
        if (interrupted) {
          spinner.warn(`Cancelled after ${report.pagesCrawled} page(s) in ${(report.durationMs / 1000).toFixed(1)}s`);
        } else {
          spinner.succeed(`Crawled ${report.pagesCrawled} page(s) in ${(report.durationMs / 1000).toFixed(1)}s`);
        }
      }

      printReport(report, config.quiet);

      if (config.json) {
        await writeJsonReport(report, config.json);
        console.log(kleur.dim(`JSON report written to ${config.json}`));
      }
      if (config.html) {
        await writeHtmlReport(report, config.html);
        console.log(kleur.dim(`HTML report written to ${config.html}`));
      }
      if (config.markdown) {
        await writeMarkdownReport(report, config.markdown);
        console.log(kleur.dim(`Markdown report written to ${config.markdown}`));
      }
      if (opts.githubAnnotations || isRunningInGithubActions()) {
        printGithubActionsAnnotations(report);
      }

      const threshold = SEVERITY_RANK[config.failOn];
      const hasErrors = threshold <= SEVERITY_RANK.error && report.summary.errors > 0;
      const hasWarnings = threshold <= SEVERITY_RANK.warning && report.summary.warnings > 0;
      const hasInfos = threshold <= SEVERITY_RANK.info && report.summary.infos > 0;
      if (threshold > 0 && (hasErrors || hasWarnings || hasInfos)) {
        process.exitCode = 1;
      }
    } catch (err) {
      if (spinner) spinner.fail("Audit failed");
      console.error(kleur.red(err instanceof Error ? err.stack ?? err.message : String(err)));
      process.exitCode = 1;
    } finally {
      process.off("SIGINT", onSigint);
    }
  });

program.parseAsync(process.argv);
