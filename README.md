# seosnap

**SEO, performance, security and agent readiness scanning, with fixes. Built for AI agents.**

```bash
seosnap https://example.com
```

## Why seosnap

Most site auditors stop at "here's what's wrong." seosnap adds two things most don't:

- **Every issue ships with a fix** — a concrete, actionable next step, not just a diagnosis.
- **Agent readiness** as a first-class category — alongside SEO, performance, and security, seosnap checks whether AI agents and answer engines (not just classic search crawlers) can actually access, parse, and trust your site: AI-crawler permissions, `llms.txt`, structured data, clean semantic structure, and machine-readable output formats for feeding straight into an agent's context.

## Features

- **SEO** — titles/meta, headings, image alt text, thin content, hreflang, canonical, Open Graph, JSON-LD, duplicate content detection across the crawl.
- **Performance** — Lighthouse Core Web Vitals (LCP, CLS) plus Performance/SEO/Accessibility/Best Practices scores.
- **Security** — missing security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), mixed content, insecure cookie flags, server/technology header leakage, exposed sensitive paths (`.env`, `.git`, etc.), with SPA-aware false-positive protection.
- **Agent readiness** — AI-crawler access (GPTBot, ClaudeBot, PerplexityBot, Google-Extended, CCBot, and more), `llms.txt` discovery, structured data presence, clean heading hierarchy, JS-shell detection, scored 0–100.
- **Two crawl modes** — follow `<a>` links (`--mode links`, default) or audit exactly the URLs declared in `sitemap.xml` (`--mode sitemap`).
- **Production-grade crawling** — automatic retry with exponential backoff, configurable per-request delay for politeness, graceful Ctrl+C cancellation.
- **Seven output formats** — pick what fits your workflow:

  | Format | Flag | Use case |
  |---|---|---|
  | console (default) | — | Human-readable terminal output |
  | json | `-f json` | CI/CD pipelines, programmatic processing |
  | html | `-f html`* | Visual reports for sharing |
  | markdown | `-f markdown` | Documentation, GitHub job summaries |
  | text | `-f text` | Plain text, greppable, no color codes |
  | llm | `-f llm` | Compact, AI-optimized (~40% smaller than XML) |
  | xml | `-f xml` | Verbose structured XML for enterprise tooling |

  \* HTML can't print to stdout — use `--html <path>` to write it to a file.

- **CI-friendly** — `--fail-on <severity>` exit-code threshold, automatic GitHub Actions `::error::`/`::warning::` annotations, Markdown output for job summaries.
- **Config file** — `seosnap.config.json` (or `.seosnaprc.json`); `seosnap init` scaffolds one.

## Install

```bash
git clone <this-repo>
cd seosnap
npm install
npm run build
npm link   # makes `seosnap` available globally
```

Requires Node.js 18.17+. Lighthouse audits also require a local Chrome/Chromium install (`chrome-launcher` auto-detects it); skip with `--no-lighthouse` if you don't have Chrome available (e.g. minimal CI images).

## Usage

```bash
seosnap https://example.com
```

### Quick recipes

Fast structural check, no Chrome required:
```bash
seosnap https://example.com --no-lighthouse --pages 200
```

Audit exactly what's in the sitemap, rather than following links:
```bash
seosnap https://example.com --mode sitemap
```

Feed a scan straight into an agent's context:
```bash
seosnap https://example.com -f llm --quiet
```

Only run security + agent-readiness checks (skip SEO/performance):
```bash
seosnap https://example.com --no-seo --no-performance
```

CI run that fails the build on errors and writes a job summary:
```bash
seosnap https://example.com --fail-on error --markdown $GITHUB_STEP_SUMMARY --quiet
```

Print multiple formats to stdout in one run:
```bash
seosnap https://example.com -f console -f llm
```

Be polite to a smaller/shared host — lower concurrency, add a delay, more retries:
```bash
seosnap https://example.com --concurrency 2 --delay 500 --retries 3
```

### Flags

| Flag | Default | Description |
|---|---|---|
| `-d, --depth <number>` | `2` | Max crawl depth from the starting URL (`--mode links` only) |
| `-p, --pages <number>` | `50` | Max number of pages to crawl / sitemap URLs to audit |
| `-c, --concurrency <number>` | `5` | Pages fetched in parallel |
| `--timeout <ms>` | `15000` | Per-request timeout |
| `--retries <number>` | `2` | Retries for timeouts, network errors, 429s, and 5xx responses (exponential backoff) |
| `--delay <ms>` | `0` | Delay before each request, per concurrency slot — a simple politeness rate limit |
| `--mode <mode>` | `links` | `links` (follow `<a>` tags) or `sitemap` (audit sitemap.xml URLs directly) |
| `--no-robots` | off | Ignore robots.txt disallow rules |
| `--no-lighthouse` | off | Skip Lighthouse audits (much faster, no Chrome needed) |
| `--no-seo` | off | Skip SEO checks |
| `--no-performance` | off | Skip performance checks |
| `--no-security` | off | Skip security checks |
| `--no-agent-readiness` | off | Skip agent readiness checks |
| `--external-links` | off | Also validate external (off-site) links |
| `--fail-on <severity>` | `error` | Exit non-zero if issues at/above this severity are found: `error`, `warning`, `info`, `none` |
| `-q, --quiet` | off | Only print summary, technical checks, and pages/links with issues |
| `-f, --format <format...>` | `console` | One or more output formats to print to stdout (repeatable) |
| `--json <path>` | — | Write a JSON report to a file |
| `--html <path>` | — | Write an HTML report to a file |
| `--markdown <path>` | — | Write a Markdown report to a file |
| `--text <path>` | — | Write a plain text report to a file |
| `--llm <path>` | — | Write a compact, AI-optimized report to a file |
| `--xml <path>` | — | Write a verbose structured XML report to a file |
| `--github-annotations` | auto | Emit `::error::`/`::warning::` workflow commands (auto-enabled when `$GITHUB_ACTIONS` is set) |
| `--config <path>` | auto-detected | Path to a config file |
| `--user-agent <ua>` | `seosnap/1.0` | Custom crawler User-Agent |

Press **Ctrl+C** once to cancel gracefully (finishes in-flight requests, still prints a partial report); press it again to force-quit immediately.

### Config file

Run `seosnap init` to scaffold a `seosnap.config.json`:

```json
{
  "maxDepth": 2,
  "maxPages": 50,
  "concurrency": 5,
  "timeoutMs": 15000,
  "respectRobots": true,
  "runLighthouse": true,
  "includeExternalLinkCheck": false,
  "mode": "links",
  "maxRetries": 2,
  "requestDelayMs": 0,
  "checks": {
    "seo": true,
    "performance": true,
    "security": true,
    "agentReadiness": true
  },
  "failOn": "error",
  "formats": ["console"],
  "userAgent": "seosnap/1.0 (+https://github.com/)"
}
```

Precedence: **CLI flags > config file > built-in defaults**. Place the config in your project root, or point to one explicitly with `--config <path>`.

### Exit codes

`0` if no issues at/above the `--fail-on` threshold were found, `1` otherwise (or on a fatal error). Use `--fail-on none` to always exit `0` regardless of findings.

## CI usage (GitHub Actions)

See [`.github/workflows/seosnap.example.yml`](.github/workflows/seosnap.example.yml) for a full example. In short:

```yaml
- name: Run seosnap
  run: |
    seosnap https://example.com \
      --no-lighthouse --pages 100 \
      --fail-on error \
      --markdown $GITHUB_STEP_SUMMARY \
      --quiet
```

Running inside GitHub Actions is auto-detected (`$GITHUB_ACTIONS`), so issues also appear as inline `::error::`/`::warning::` annotations without any extra flag.

## Programmatic use

```ts
import { runAudit } from "seosnap";

const report = await runAudit({
  baseUrl: "https://example.com",
  maxDepth: 2,
  maxPages: 50,
  concurrency: 5,
  userAgent: "my-crawler/1.0",
  respectRobots: true,
  timeoutMs: 15000,
  runLighthouse: false,
  includeExternalLinkCheck: false,
  mode: "links",
  maxRetries: 2,
  requestDelayMs: 0,
  checks: { seo: true, performance: false, security: true, agentReadiness: true },
});

console.log(report.summary);
console.log(report.summary.byCategory);       // errors/warnings/info per category
console.log(report.security.exposedPaths);    // .env, .git, etc. exposure checks
console.log(report.agentReadiness);            // score + underlying signals
console.log(report.technical.aiCrawlers);      // GPTBot, ClaudeBot, etc. access rules

// Every issue carries a `fix` field:
for (const page of report.pages) {
  for (const issue of page.issues) {
    console.log(issue.severity, issue.category, issue.message, "->", issue.fix);
  }
}
```

Pass an `AbortSignal` via `signal` in the options to support cancellation from your own code.

## Project layout

```
src/
  analyzers/    seo (onPage), technical, security, agent-readiness, links, duplicates, performance
  crawler/      BFS link-crawler, sitemap-driven crawler, shared per-page audit logic
  reporters/    terminal, json/html (file.ts), markdown, text, llm, xml, format dispatcher, GitHub Actions
  utils/        URL normalization, HTTP fetch wrapper (retries, timeout, cancellation, headers/cookies)
  config.ts     config file loading/merging + `init` scaffold
  audit.ts      ties crawler + analyzers into a full report
  cli.ts        commander-based CLI entrypoint
  index.ts      library entrypoint for programmatic use
```

## Notes

- The link-crawl mode stays on the starting URL's host and only follows internal links by default.
- Lighthouse audits launch a headless Chrome instance per run (reused across pages) — the slowest part of the scan; skip it with `--no-lighthouse` for quick structural checks.
- Security's exposed-path check probes a random control path first; if the server 200s everything (common for SPAs with a catch-all route), the exposed-path checks are skipped rather than producing false positives.
- AI-crawler rules are read from `robots.txt` per user-agent; a site with no `robots.txt` at all is reported as allowing all of them (the correct default interpretation).
- The `llm` format is intentionally terse (delimited lines, no padding) — point an agent at it directly rather than parsing the `console` or `html` output.
