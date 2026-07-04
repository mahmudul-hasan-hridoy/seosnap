# seosnap

Snap a full SEO picture of any website — on-page, technical, links, and performance — right from your terminal or CI pipeline.

```bash
seosnap https://example.com
```

## Features

- **On-page SEO** — title/meta length, H1 rules, heading hierarchy, image alt text, thin content, lang/viewport (incl. zoom-blocking anti-pattern), canonical tags, robots meta, Open Graph, JSON-LD structured data, hreflang validation.
- **Technical SEO** — robots.txt, sitemap.xml discovery + URL count, HTTPS, llms.txt discovery, AI-crawler access rules (GPTBot, ClaudeBot, PerplexityBot, Google-Extended, CCBot, etc.)
- **Link auditing** — crawls internal links, flags broken links (4xx/5xx/unreachable), optional external link checking, deduplicated across the whole crawl. Non-HTML resources (PDFs, images, fonts, XML, etc.) are HEAD-checked for existence but never wasted as full crawl targets.
- **Duplicate content detection** — flags pages sharing an identical title or meta description.
- **Performance** — Lighthouse Core Web Vitals (LCP, CLS) plus Performance/SEO/Accessibility/Best Practices scores.
- **Two crawl modes** — follow `<a>` links (`--mode links`, default) or audit exactly the URLs declared in `sitemap.xml` (`--mode sitemap`).
- **Production-grade crawling** — automatic retry with exponential backoff on timeouts/5xx/429, configurable per-request delay for politeness/rate-limiting, graceful Ctrl+C cancellation that finishes in-flight work.
- **Three report formats** — colored terminal output (with `--quiet` mode for CI logs), plus JSON, HTML (Tailwind, dark mode, responsive), and Markdown exports.
- **CI-friendly** — `--fail-on <severity>` exit-code threshold, automatic GitHub Actions `::error::`/`::warning::` annotations, Markdown output for job summaries.
- **Config file** — `seosnap.config.json` (or `.seosnaprc.json`) so you don't need a wall of flags every run; `seosnap init` scaffolds one.

## Install

```bash
git clone <this-repo>
cd seosnap
npm install
npm run build
npm link   # makes `seosnap` available globally
```

Requires **Node.js 18.17+**. Lighthouse audits also require a local Chrome/Chromium install (`chrome-launcher` auto-detects it). Skip with `--no-lighthouse` if Chrome isn't available (e.g. minimal CI images).

## Usage

```bash
seosnap https://example.com
```

### Quick recipes

Fast structural check — no Chrome required:
```bash
seosnap https://example.com --no-lighthouse --pages 200
```

Audit exactly what's in the sitemap, rather than following links:
```bash
seosnap https://example.com --mode sitemap
```

Generate all three report formats at once:
```bash
seosnap https://example.com --html report.html --markdown report.md --json report.json
```

CI run that fails the build on errors and writes a job summary:
```bash
seosnap https://example.com --fail-on error --markdown $GITHUB_STEP_SUMMARY --quiet
```

Be polite to a smaller or shared host — lower concurrency, add a delay, more retries:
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
| `--external-links` | off | Also validate external (off-site) links |
| `--fail-on <severity>` | `error` | Exit non-zero if issues at/above this severity are found: `error`, `warning`, `info`, `none` |
| `-q, --quiet` | off | Only print summary, technical checks, and pages/links with issues |
| `--json <path>` | — | Write a full JSON report |
| `--html <path>` | — | Write a shareable HTML report (Tailwind CSS, dark mode, responsive) |
| `--markdown <path>` | — | Write a Markdown report (handy for `$GITHUB_STEP_SUMMARY`) |
| `--github-annotations` | auto | Emit `::error::`/`::warning::` workflow commands (auto-enabled when `$GITHUB_ACTIONS` is set) |
| `--config <path>` | auto-detected | Path to a config file |
| `--user-agent <ua>` | `seosnap/0.3` | Custom crawler User-Agent |

Press **Ctrl+C** once to cancel gracefully (finishes in-flight requests, still prints a partial report). Press it again to force-quit immediately.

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
  "failOn": "error",
  "userAgent": "seosnap/0.3 (+https://github.com/)"
}
```

Precedence: **CLI flags > config file > built-in defaults**. Place the config in your project root, or point to it explicitly with `--config <path>`.

### Exit codes

`0` if no issues at/above the `--fail-on` threshold were found, `1` otherwise (or on a fatal error). Use `--fail-on none` to always exit `0` regardless of findings.

## CI usage (GitHub Actions)

```yaml
- name: Run seosnap audit
  run: |
    seosnap https://example.com \
      --no-lighthouse --pages 100 \
      --fail-on error \
      --markdown $GITHUB_STEP_SUMMARY \
      --quiet
```

Running inside GitHub Actions is auto-detected (`$GITHUB_ACTIONS`), so issues appear as inline `::error::`/`::warning::` annotations without any extra flag.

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
});

console.log(report.summary);
console.log(report.technical.aiCrawlers);  // GPTBot, ClaudeBot, etc. access rules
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

- The link-crawl mode stays on the starting URL's host and only follows HTML internal links. Non-HTML resources (.pdf, .xml, .js, .css, images, fonts, etc.) are excluded from the crawl queue but still checked for existence via HEAD requests.
- Lighthouse audits launch a headless Chrome instance per run — the slowest part. Skip with `--no-lighthouse` for quick structural checks.
- Broken-link checking deduplicates URLs across all crawled pages so each unique link is only HEAD-checked once.
- AI-crawler rules are read from `robots.txt` per user-agent. A site with no `robots.txt` is reported as allowing all of them (the correct default interpretation).
