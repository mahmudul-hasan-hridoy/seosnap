# seo-audit-cli

Crawl a website and audit it for on-page, technical, link, and performance SEO issues — right from your terminal, or your CI pipeline.

```bash
seo-audit https://example.com
```

## Features

- **On-page SEO** — title/meta length, H1 rules, heading hierarchy, image alt text, thin content, lang/viewport (incl. zoom-blocking anti-pattern), canonical tags, robots meta, Open Graph, JSON-LD structured data, **hreflang validation**.
- **Technical SEO** — robots.txt, sitemap.xml discovery + URL count, HTTPS, **llms.txt discovery**, **AI-crawler access rules** (GPTBot, ClaudeBot, PerplexityBot, Google-Extended, CCBot, etc.)
- **Link auditing** — crawls internal links, flags broken links (4xx/5xx/unreachable), optional external link checking, deduplicated across the whole crawl.
- **Duplicate content detection** — flags pages sharing an identical title or meta description.
- **Performance** — Lighthouse Core Web Vitals (LCP, CLS) plus Performance/SEO/Accessibility/Best Practices scores.
- **Two crawl modes** — follow `<a>` links (`--mode links`, default) or audit exactly the URLs declared in `sitemap.xml` (`--mode sitemap`).
- **Production-grade crawling** — automatic retry with exponential backoff on timeouts/5xx/429, configurable per-request delay for politeness/rate-limiting, graceful Ctrl+C cancellation that finishes in-flight work.
- **Reports** — colored terminal output (with a `--quiet` mode for CI logs), plus JSON, HTML, and Markdown exports.
- **CI-friendly** — `--fail-on <severity>` exit-code threshold, automatic GitHub Actions `::error::`/`::warning::` annotations, Markdown output for job summaries.
- **Config file** — `seoaudit.config.json` (or `.seoauditrc.json`) so you don't need a wall of flags every run; `seo-audit init` scaffolds one.

## Install

```bash
git clone <this-repo>
cd seo-audit-cli
npm install
npm run build
npm link   # makes `seo-audit` available globally
```

Requires Node.js 18.17+. Lighthouse audits also require a local Chrome/Chromium install (`chrome-launcher` auto-detects it); skip with `--no-lighthouse` if you don't have Chrome available (e.g. minimal CI images).

## Usage

```bash
seo-audit https://example.com
```

### Quick recipes

Fast structural check, no Chrome required:
```bash
seo-audit https://example.com --no-lighthouse --pages 200
```

Audit exactly what's in the sitemap, rather than following links:
```bash
seo-audit https://example.com --mode sitemap
```

CI run that fails the build on errors and writes a job summary:
```bash
seo-audit https://example.com --fail-on error --markdown $GITHUB_STEP_SUMMARY --quiet
```

Be polite to a smaller/shared host — lower concurrency, add a delay, more retries:
```bash
seo-audit https://example.com --concurrency 2 --delay 500 --retries 3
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
| `--external-links` | off | Also validate external (off-site) links |
| `--fail-on <severity>` | `error` | Exit non-zero if issues at/above this severity are found: `error`, `warning`, `info`, `none` |
| `-q, --quiet` | off | Only print summary, technical checks, and pages/links with issues |
| `--json <path>` | — | Write a full JSON report |
| `--html <path>` | — | Write a shareable HTML report |
| `--markdown <path>` | — | Write a Markdown report (handy for `$GITHUB_STEP_SUMMARY`) |
| `--github-annotations` | auto | Emit `::error::`/`::warning::` workflow commands (auto-enabled when `$GITHUB_ACTIONS` is set) |
| `--config <path>` | auto-detected | Path to a config file |
| `--user-agent <ua>` | `seo-audit-cli/0.2` | Custom crawler User-Agent |

Press **Ctrl+C** once to cancel gracefully (finishes in-flight requests, still prints a partial report); press it again to force-quit immediately.

### Config file

Run `seo-audit init` to scaffold a `seoaudit.config.json`:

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
  "failOn": "error",
  "userAgent": "seo-audit-cli/0.2 (+https://github.com/)"
}
```

Precedence: **CLI flags > config file > built-in defaults**. Place the config in your project root, or point to one explicitly with `--config <path>`.

### Exit codes

`0` if no issues at/above the `--fail-on` threshold were found, `1` otherwise (or on a fatal error). Use `--fail-on none` to always exit `0` regardless of findings.

## CI usage (GitHub Actions)

See [`.github/workflows/seo-audit.example.yml`](.github/workflows/seo-audit.example.yml) for a full example. In short:

```yaml
- name: Run SEO audit
  run: |
    seo-audit https://example.com \
      --no-lighthouse --pages 100 \
      --fail-on error \
      --markdown $GITHUB_STEP_SUMMARY \
      --quiet
```

Running inside GitHub Actions is auto-detected (`$GITHUB_ACTIONS`), so issues also appear as inline `::error::`/`::warning::` annotations without any extra flag.

## Programmatic use

```ts
import { runAudit } from "seo-audit-cli";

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
});

console.log(report.summary);
console.log(report.technical.aiCrawlers);   // GPTBot, ClaudeBot, etc. access rules
console.log(report.duplicateTitles);
```

Pass an `AbortSignal` via `signal` in the options to support cancellation from your own code.

## Project layout

```
src/
  analyzers/    on-page, technical, links, duplicates, performance analyzers
  crawler/      BFS link-crawler, sitemap-driven crawler, shared per-page audit logic
  reporters/    terminal, JSON, HTML, Markdown, GitHub Actions annotations
  utils/        URL normalization, HTTP fetch wrapper (retries, timeout, cancellation)
  config.ts     config file loading/merging + `init` scaffold
  audit.ts      ties crawler + analyzers into a full report
  cli.ts        commander-based CLI entrypoint
  index.ts      library entrypoint for programmatic use
```

## Notes

- The link-crawl mode stays on the starting URL's host and only follows internal links by default.
- Lighthouse audits launch a headless Chrome instance per run (reused across pages) — the slowest part of the audit; skip it with `--no-lighthouse` for quick structural checks.
- Broken-link checking deduplicates URLs across all crawled pages so each unique link is only checked once.
- AI-crawler rules are read from `robots.txt` per user-agent; a site with no `robots.txt` at all is reported as allowing all of them (the correct default interpretation).