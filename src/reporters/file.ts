import { writeFile } from "node:fs/promises";
import type { AuditReport } from "../types/index.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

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

function shortPath(url: string): string {
  try {
    const u = new URL(url);
    return (u.pathname + u.search).replace(/\/$/, "") || "/";
  } catch {
    return url;
  }
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit", timeZoneName: "short",
    });
  } catch {
    return iso;
  }
}

// ── Lucide icon helper ────────────────────────────────────────────────────────
// All paths sourced from https://lucide.dev  (ISC licence, attribution not required)

function icon(paths: string, size = 14): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const IC = {
  alertCircle:   `<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>`,
  alertTriangle: `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>`,
  info:          `<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>`,
  checkCircle:   `<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>`,
  check:         `<polyline points="20 6 9 13 4 8"/>`,
  xCircle:       `<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>`,
  minus:         `<line x1="5" y1="12" x2="19" y2="12"/>`,
  chevronDown:   `<polyline points="6 9 12 15 18 9"/>`,
  externalLink:  `<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>`,
  link:          `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
  link2Off:      `<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 0 1 4 8"/><line x1="8" y1="12" x2="12" y2="12"/><line x1="2" y1="2" x2="22" y2="22"/>`,
  globe:         `<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>`,
  shieldCheck:   `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>`,
  bot:           `<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8" y2="16"/><line x1="16" y1="16" x2="16" y2="16"/>`,
  layers:        `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>`,
  barChart2:     `<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>`,
  fileText:      `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>`,
  map:           `<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>`,
  zap:           `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
  activity:      `<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>`,
};

// ── CSS ───────────────────────────────────────────────────────────────────────

const CSS = `
/* ── Reset ─────────────────────────────────────────────────────────────── */
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}

/* ── Design tokens ──────────────────────────────────────────────────────── */
:root{
  --font:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif;
  --mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,"Liberation Mono",monospace;

  /* Palette */
  --bg:        #f4f6fa;
  --surface:   #ffffff;
  --surface-2: #f8fafc;
  --border:    #e2e7f0;
  --border-2:  #edf0f6;

  /* Text */
  --tx:   #0d1526;
  --tx-2: #4a5568;
  --tx-3: #8896b0;

  /* Accent */
  --accent:     #4f48e8;
  --accent-dim: #ececfd;

  /* Semantic */
  --err:    #d42b3c; --err-bg: #fff1f3; --err-bd: #ffd0d6; --err-tx: #8b0f1e;
  --wrn:    #c07c0e; --wrn-bg: #fffaeb; --wrn-bd: #fde9aa; --wrn-tx: #7a520d;
  --inf:    #1a5fd4; --inf-bg: #f0f5ff; --inf-bd: #c0d2ff; --inf-tx: #133d9a;
  --ok:     #0a9d6e; --ok-bg:  #f0fdf8; --ok-bd:  #9eecd6; --ok-tx:  #075e43;

  /* Chrome */
  --radius:3px;--radius-sm:6px;--radius-md:10px;
  --shadow-sm:0 1px 2px rgba(13,21,38,.05),0 1px 4px rgba(13,21,38,.07);
  --shadow:   0 2px 8px rgba(13,21,38,.08),0 1px 3px rgba(13,21,38,.05);

  /* Header bg with blur fallback */
  --header-bg:rgba(244,246,250,.92);
}

/* ── Dark mode ──────────────────────────────────────────────────────────── */
@media(prefers-color-scheme:dark){
  :root{
    --bg:      #0b0d13;
    --surface: #12151e;
    --surface-2:#181c28;
    --border:  #242a38;
    --border-2:#1b2030;

    --tx:  #e4eaf6;
    --tx-2:#7f8fa8;
    --tx-3:#464f66;

    --accent:    #7b75f7;
    --accent-dim:#1d1e46;

    --err-bg:rgba(212,43,60,.13); --err-bd:rgba(212,43,60,.3); --err-tx:#ff8b97;
    --wrn-bg:rgba(192,124,14,.13);--wrn-bd:rgba(192,124,14,.3);--wrn-tx:#fbbe3e;
    --inf-bg:rgba(26,95,212,.13); --inf-bd:rgba(26,95,212,.3); --inf-tx:#7aaefd;
    --ok-bg: rgba(10,157,110,.13);--ok-bd: rgba(10,157,110,.3);--ok-tx: #3ed6a4;

    --header-bg:rgba(11,13,19,.92);
  }
}

/* ── Base ────────────────────────────────────────────────────────────────── */
body{
  font-family:var(--font);background:var(--bg);color:var(--tx);
  font-size:14px;line-height:1.55;-webkit-font-smoothing:antialiased;
  min-height:100vh;
}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
svg{display:inline-block;vertical-align:middle;flex-shrink:0}

/* ── Wrapper ─────────────────────────────────────────────────────────────── */
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}

/* ── Header ──────────────────────────────────────────────────────────────── */
.header{
  position:sticky;top:0;z-index:50;
  background:var(--header-bg);
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border-bottom:1px solid var(--border);
  box-shadow:var(--shadow-sm);
}
.header-inner{
  display:flex;align-items:center;justify-content:space-between;
  gap:16px;padding:12px 20px;
}
.header-brand{display:flex;align-items:center;gap:10px;min-width:0}
.brand-icon{
  width:32px;height:32px;border-radius:var(--radius-sm);
  background:var(--accent-dim);display:flex;align-items:center;justify-content:center;
  color:var(--accent);flex-shrink:0;
}
.brand-text{min-width:0}
.brand-name{
  font-size:13px;font-weight:700;letter-spacing:-.01em;
  color:var(--tx);line-height:1.2;
}
.brand-url{
  font-size:11.5px;color:var(--accent);
  display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  max-width:280px;
}
@media(min-width:640px){.brand-url{max-width:480px}}
.header-meta{text-align:right;flex-shrink:0;line-height:1.45}
.meta-date{font-size:12px;color:var(--tx-2)}
.meta-stats{font-size:11.5px;color:var(--tx-3)}

/* ── Main ────────────────────────────────────────────────────────────────── */
main{padding:32px 0 72px;display:flex;flex-direction:column;gap:32px}

/* ── Section heading ─────────────────────────────────────────────────────── */
.sh{
  display:flex;align-items:center;gap:7px;
  font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;
  color:var(--tx-3);margin-bottom:12px;
}
.sh svg{color:var(--tx-3)}
.sh-count{
  display:inline-flex;align-items:center;justify-content:center;
  font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px;
  margin-left:4px;letter-spacing:0;text-transform:none;
}
.sh-count--err{background:var(--err-bg);color:var(--err-tx);border:1px solid var(--err-bd)}
.sh-count--ok {background:var(--ok-bg); color:var(--ok-tx); border:1px solid var(--ok-bd)}

/* ── Panel (card container) ──────────────────────────────────────────────── */
.panel{
  background:var(--surface);border:1px solid var(--border);
  border-radius:var(--radius-md);box-shadow:var(--shadow-sm);overflow:hidden;
}

/* ── Summary cards ───────────────────────────────────────────────────────── */
.cards{display:grid;gap:10px;grid-template-columns:repeat(2,1fr)}
@media(min-width:480px){.cards{grid-template-columns:repeat(3,1fr)}}
@media(min-width:720px){.cards{grid-template-columns:repeat(6,1fr)}}

.card{
  background:var(--surface);border:1px solid var(--border);
  border-radius:var(--radius-md);box-shadow:var(--shadow-sm);
  padding:16px 12px;text-align:center;
}
.card-num{
  font-size:28px;font-weight:700;letter-spacing:-.03em;line-height:1;
  margin-bottom:5px;color:var(--tx);
}
.card-label{font-size:11px;color:var(--tx-3);font-weight:500}

.card--err {border-color:var(--err-bd);background:var(--err-bg)}
.card--err  .card-num{color:var(--err)}
.card--wrn {border-color:var(--wrn-bd);background:var(--wrn-bg)}
.card--wrn  .card-num{color:var(--wrn)}
.card--inf  .card-num{color:var(--inf)}

/* ── Table ───────────────────────────────────────────────────────────────── */
.tbl{width:100%;border-collapse:collapse;font-size:13px}
.tbl th{
  text-align:left;padding:10px 16px;
  font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;
  color:var(--tx-3);background:var(--surface-2);border-bottom:1px solid var(--border);
}
.tbl td{
  padding:12px 16px;border-bottom:1px solid var(--border-2);
  vertical-align:middle;color:var(--tx-2);
}
.tbl tbody tr:last-child td{border-bottom:none}
.tbl tbody tr:hover{background:var(--surface-2)}

/* ── Tech table ──────────────────────────────────────────────────────────── */
.tech-pass{color:var(--ok);display:inline-flex;align-items:center;gap:4px}
.tech-fail{color:var(--err);display:inline-flex;align-items:center;gap:4px}
.tech-label{font-weight:500;color:var(--tx)}
.tech-detail{font-size:12.5px;color:var(--tx-2)}
.tech-detail a{color:var(--accent)}
.tech-detail code{font-family:var(--mono);font-size:11.5px;background:var(--surface-2);padding:1px 5px;border-radius:3px}

/* ── AI crawlers ─────────────────────────────────────────────────────────── */
.crawlers{display:grid;gap:8px;grid-template-columns:repeat(2,1fr);padding:16px}
@media(min-width:480px){.crawlers{grid-template-columns:repeat(3,1fr)}}
@media(min-width:640px){.crawlers{grid-template-columns:repeat(4,1fr)}}
@media(min-width:900px){.crawlers{grid-template-columns:repeat(5,1fr)}}

.crawler{
  display:flex;align-items:center;gap:8px;
  padding:9px 12px;border-radius:var(--radius-sm);
  border:1px solid var(--border);font-size:12.5px;font-weight:500;
  color:var(--tx-2);background:var(--surface-2);
}
.crawler--ok {border-color:var(--ok-bd);background:var(--ok-bg);color:var(--ok-tx)}
.crawler--no {border-color:var(--err-bd);background:var(--err-bg);color:var(--err-tx)}
.crawler-icon{flex-shrink:0}

/* ── Duplicate groups ────────────────────────────────────────────────────── */
.dup-grid{display:grid;gap:0;padding:0}
.dup-group{
  padding:14px 16px;border-bottom:1px solid var(--border-2);
}
.dup-group:last-child{border-bottom:none}
.dup-value{
  font-size:13px;font-weight:500;color:var(--tx);
  margin-bottom:6px;word-break:break-word;
}
.dup-count{font-weight:400;color:var(--tx-3);margin-left:5px;font-size:12px}
.dup-urls{list-style:none;display:flex;flex-direction:column;gap:3px}
.dup-url{
  font-family:var(--mono);font-size:11.5px;color:var(--tx-3);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}

/* ── Broken links ────────────────────────────────────────────────────────── */
.bl-wrap{overflow-x:auto}
.bl-url{font-family:var(--mono);font-size:12px;word-break:break-all}
.bl-status{
  display:inline-block;font-size:11px;font-weight:600;
  padding:3px 9px;border-radius:99px;white-space:nowrap;
  background:var(--err-bg);color:var(--err-tx);border:1px solid var(--err-bd);
}
.bl-found{font-family:var(--mono);font-size:11.5px;color:var(--tx-3)}

/* ── Page rows ───────────────────────────────────────────────────────────── */
.pages{display:flex;flex-direction:column;gap:6px}

.page-row{
  background:var(--surface);border:1px solid var(--border);
  border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-sm);
}
details.page-row[open]{border-color:var(--border)}

.page-sum{
  display:flex;align-items:center;gap:10px;
  padding:11px 14px;cursor:pointer;user-select:none;list-style:none;
}
.page-sum::-webkit-details-marker{display:none}
.page-sum:hover{background:var(--surface-2)}

/* Status pill */
.st{
  font-family:var(--mono);font-size:11px;font-weight:700;
  padding:2px 7px;border-radius:99px;flex-shrink:0;letter-spacing:.01em;
}
.st-2{color:var(--ok-tx);background:var(--ok-bg);border:1px solid var(--ok-bd)}
.st-3{color:var(--wrn-tx);background:var(--wrn-bg);border:1px solid var(--wrn-bd)}
.st-4,.st-5,.st-e{color:var(--err-tx);background:var(--err-bg);border:1px solid var(--err-bd)}

/* Path */
.page-path{
  flex:1;min-width:0;font-size:13px;font-weight:500;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--accent);
}
.page-path:hover{text-decoration:underline}

/* Badges strip */
.page-badges{display:flex;align-items:center;gap:5px;flex-shrink:0}

.bdg{
  display:inline-flex;align-items:center;gap:4px;
  font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:99px;border:1px solid;
  white-space:nowrap;
}
.bdg--err{background:var(--err-bg);color:var(--err-tx);border-color:var(--err-bd)}
.bdg--wrn{background:var(--wrn-bg);color:var(--wrn-tx);border-color:var(--wrn-bd)}
.bdg--inf{background:var(--inf-bg);color:var(--inf-tx);border-color:var(--inf-bd)}
.bdg--ok {background:var(--ok-bg); color:var(--ok-tx); border-color:var(--ok-bd)}

/* Chevron */
.chev{color:var(--tx-3);flex-shrink:0;transition:transform .18s ease}
details.page-row[open] .chev{transform:rotate(180deg)}

/* Expanded body */
.page-body{
  border-top:1px solid var(--border-2);
  padding:12px 14px 15px;
  display:flex;flex-direction:column;gap:10px;
}

.page-meta{
  font-family:var(--mono);font-size:11.5px;color:var(--tx-3);
  display:flex;flex-wrap:wrap;gap:4px 14px;
}
.page-meta span+span::before{content:"·";margin-right:14px;display:none}

.perf-row{
  display:flex;flex-wrap:wrap;gap:6px 14px;
  font-family:var(--mono);font-size:12px;color:var(--tx-2);
  padding:8px 10px;background:var(--surface-2);border-radius:var(--radius-sm);
  border:1px solid var(--border-2);
}
.perf-item b{color:var(--tx);font-weight:600}

/* Issue list */
.issue-list{display:flex;flex-direction:column;gap:5px}
.issue{
  display:flex;align-items:flex-start;gap:9px;
  padding:9px 11px;border-radius:var(--radius-sm);border:1px solid;
  font-size:13px;line-height:1.45;
}
.issue-ico{flex-shrink:0;margin-top:1px}
.issue--err{background:var(--err-bg);border-color:var(--err-bd);color:var(--err-tx)}
.issue--wrn{background:var(--wrn-bg);border-color:var(--wrn-bd);color:var(--wrn-tx)}
.issue--inf{background:var(--inf-bg);border-color:var(--inf-bd);color:var(--inf-tx)}

.no-issues{
  display:flex;align-items:center;gap:7px;
  font-size:13px;color:var(--ok-tx);
}

/* ── Empty state ─────────────────────────────────────────────────────────── */
.empty{
  display:flex;align-items:center;justify-content:center;gap:8px;
  padding:28px 16px;font-size:13px;color:var(--ok-tx);
}

/* ── Footer ──────────────────────────────────────────────────────────────── */
.footer{
  text-align:center;padding:24px 20px;
  border-top:1px solid var(--border);
  font-size:12px;color:var(--tx-3);
}
.footer a{color:var(--tx-3)}
.footer a:hover{color:var(--tx-2)}

/* ── Responsive ──────────────────────────────────────────────────────────── */
@media(max-width:480px){
  .header-meta .meta-date{display:none}
  .tbl th:nth-child(3),.tbl td:nth-child(3){display:none}
  .page-badges .bdg--inf{display:none}
}

/* ── Print ───────────────────────────────────────────────────────────────── */
@media print{
  .header{position:static;box-shadow:none;backdrop-filter:none}
  details{display:block!important}
  .chev{display:none}
  .page-row{break-inside:avoid}
}
`.trim();

// ── HTML report ───────────────────────────────────────────────────────────────

export async function writeHtmlReport(report: AuditReport, outPath: string): Promise<void> {
  const generated = fmtDate(report.finishedAt);
  const tech = report.technical;

  // ── Status pill helper ────────────────────────────────────────────────────

  function statusPill(code: number | null): string {
    const c = code ?? 0;
    const cls = c >= 500 ? "st-5" : c >= 400 ? "st-4" : c >= 300 ? "st-3" : c >= 200 ? "st-2" : "st-e";
    return `<span class="st ${cls}">${code ?? "ERR"}</span>`;
  }

  // ── Page rows ─────────────────────────────────────────────────────────────

  const pagesHtml = report.pages.map((page) => {
    const errs  = page.issues.filter((i) => i.severity === "error");
    const warns = page.issues.filter((i) => i.severity === "warning");
    const infos = page.issues.filter((i) => i.severity === "info");
    const hasIssues = page.issues.length > 0;

    // Badges
    const badges = [
      errs.length  ? `<span class="bdg bdg--err">${icon(IC.alertCircle, 11)} ${errs.length}</span>`  : "",
      warns.length ? `<span class="bdg bdg--wrn">${icon(IC.alertTriangle, 11)} ${warns.length}</span>` : "",
      infos.length ? `<span class="bdg bdg--inf">${icon(IC.info, 11)} ${infos.length}</span>`         : "",
      !hasIssues   ? `<span class="bdg bdg--ok">${icon(IC.check, 11)} Clean</span>`                   : "",
    ].filter(Boolean).join("");

    // Meta row
    const metaParts = [
      `Depth ${page.depth}`,
      page.loadTimeMs  != null ? `${page.loadTimeMs} ms`         : null,
      page.contentType ? escapeHtml(page.contentType.split(";")[0]) : null,
      page.onPage?.wordCount ? `${page.onPage.wordCount} words`   : null,
      page.redirectedTo ? `→ ${escapeHtml(page.redirectedTo)}`    : null,
    ].filter(Boolean).map((t) => `<span>${t}</span>`).join("");

    // Performance
    const perf = page.performance;
    const perfHtml = perf
      ? `<div class="perf-row">
          ${perf.performanceScore != null ? `<span class="perf-item">${icon(IC.zap, 12)} Perf <b>${perf.performanceScore}/100</b></span>` : ""}
          ${perf.seoScore         != null ? `<span class="perf-item">${icon(IC.activity, 12)} SEO <b>${perf.seoScore}/100</b></span>` : ""}
          ${perf.lcpMs            != null ? `<span class="perf-item">LCP <b>${(perf.lcpMs / 1000).toFixed(2)}s</b></span>` : ""}
          ${perf.clsScore         != null ? `<span class="perf-item">CLS <b>${perf.clsScore.toFixed(3)}</b></span>` : ""}
          ${perf.ttfbMs           != null ? `<span class="perf-item">TTFB <b>${perf.ttfbMs}ms</b></span>` : ""}
        </div>` : "";

    // Issues
    const issuesHtml = page.issues.map((iss) => {
      const [cls, ico] =
        iss.severity === "error"   ? ["issue--err", icon(IC.alertCircle,   14)] :
        iss.severity === "warning" ? ["issue--wrn", icon(IC.alertTriangle, 14)] :
                                     ["issue--inf", icon(IC.info,          14)];
      return `<div class="issue ${cls}"><span class="issue-ico">${ico}</span><span>${escapeHtml(iss.message)}</span></div>`;
    }).join("");

    return `
<details class="page-row" ${hasIssues ? "open" : ""}>
  <summary class="page-sum">
    ${statusPill(page.statusCode)}
    <a class="page-path" href="${escapeHtml(page.url)}" target="_blank" rel="noopener"
       title="${escapeHtml(page.url)}" onclick="event.stopPropagation()">${escapeHtml(shortPath(page.url))}</a>
    <div class="page-badges">${badges}</div>
    <span class="chev">${icon(IC.chevronDown, 15)}</span>
  </summary>
  <div class="page-body">
    <div class="page-meta">${metaParts}</div>
    ${perfHtml}
    ${hasIssues
      ? `<div class="issue-list">${issuesHtml}</div>`
      : `<div class="no-issues">${icon(IC.checkCircle, 15)} No issues found.</div>`}
  </div>
</details>`;
  }).join("\n");

  // ── Broken links ──────────────────────────────────────────────────────────

  const brokenHtml = report.brokenLinks.length === 0
    ? `<div class="empty">${icon(IC.checkCircle, 15)} No broken links found.</div>`
    : `<div class="bl-wrap">
        <table class="tbl">
          <thead><tr>
            <th>URL</th>
            <th>Status</th>
            <th>Found on</th>
          </tr></thead>
          <tbody>
            ${report.brokenLinks.map((lnk) => `
            <tr>
              <td class="bl-url"><a href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener">${escapeHtml(lnk.url)}</a></td>
              <td><span class="bl-status">${lnk.error ? escapeHtml(lnk.error) : `HTTP ${lnk.statusCode}`}</span></td>
              <td class="bl-found">${lnk.foundOnPages.slice(0, 3).map((p) =>
                `<div class="truncate" style="max-width:220px" title="${escapeHtml(p)}">${escapeHtml(shortPath(p))}</div>`
              ).join("") + (lnk.foundOnPages.length > 3 ? `<div>+${lnk.foundOnPages.length - 3} more</div>` : "")}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>`;

  // ── AI crawlers ───────────────────────────────────────────────────────────

  const crawlersHtml = tech.aiCrawlers.map((rule) => {
    const [cls, ico] =
      rule.allowed === null  ? ["",            icon(IC.minus,      14)] :
      rule.allowed           ? ["crawler--ok", icon(IC.check,      14)] :
                               ["crawler--no", icon(IC.xCircle,    14)];
    return `<div class="crawler ${cls}"><span class="crawler-icon">${ico}</span>${escapeHtml(rule.agent)}</div>`;
  }).join("");

  // ── Duplicate groups ──────────────────────────────────────────────────────

  function dupHtml(groups: typeof report.duplicateTitles): string {
    if (groups.length === 0)
      return `<div class="empty">${icon(IC.checkCircle, 15)} No duplicates found.</div>`;
    return `<div class="dup-grid">${groups.map((g) =>
      `<div class="dup-group">
        <div class="dup-value">&ldquo;${escapeHtml(g.value || "(empty)")}&rdquo;<span class="dup-count">— ${g.urls.length} pages</span></div>
        <ul class="dup-urls">${g.urls.map((u) => `<li class="dup-url" title="${escapeHtml(u)}">${escapeHtml(u)}</li>`).join("")}</ul>
      </div>`
    ).join("")}</div>`;
  }

  // ── Technical rows ────────────────────────────────────────────────────────

  function techRow(label: string, ok: boolean, detail: string): string {
    return `<tr>
      <td><span class="tech-label">${label}</span></td>
      <td>${ok
        ? `<span class="tech-pass">${icon(IC.checkCircle, 14)}</span>`
        : `<span class="tech-fail">${icon(IC.xCircle,     14)}</span>`}</td>
      <td class="tech-detail">${detail}</td>
    </tr>`;
  }

  // ── Summary cards ─────────────────────────────────────────────────────────

  function card(num: number | string, label: string, mod = ""): string {
    return `<div class="card${mod ? " " + mod : ""}">
      <div class="card-num">${num}</div>
      <div class="card-label">${label}</div>
    </div>`;
  }

  const hasDuplicates = report.duplicateTitles.length > 0 || report.duplicateMetaDescriptions.length > 0;
  const pagesWithErrors = report.pages.filter((p) => p.issues.some((i) => i.severity === "error")).length;
  const pagesClean      = report.pages.filter((p) => p.issues.length === 0).length;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>seosnap — ${escapeHtml(report.baseUrl)}</title>
  <style>${CSS}</style>
</head>
<body>

<!-- ╔═ HEADER ══════════════════════════════════════════════════════════════╗ -->
<header class="header">
  <div class="header-inner wrap">
    <div class="header-brand">
      <div class="brand-icon">${icon(IC.activity, 17)}</div>
      <div class="brand-text">
        <div class="brand-name">seosnap</div>
        <a class="brand-url" href="${escapeHtml(report.baseUrl)}" target="_blank" rel="noopener">
          ${escapeHtml(report.baseUrl)}
        </a>
      </div>
    </div>
    <div class="header-meta">
      <div class="meta-date">${escapeHtml(generated)}</div>
      <div class="meta-stats">${report.pagesCrawled} pages · ${(report.durationMs / 1000).toFixed(1)}s</div>
    </div>
  </div>
</header>

<!-- ╔═ MAIN ════════════════════════════════════════════════════════════════╗ -->
<main>
<div class="wrap">

  <!-- Summary cards -->
  <div class="cards">
    ${card(report.pagesCrawled, "Pages crawled")}
    ${card(report.summary.errors,   "Errors",   report.summary.errors   > 0 ? "card--err" : "")}
    ${card(report.summary.warnings, "Warnings", report.summary.warnings > 0 ? "card--wrn" : "")}
    ${card(report.summary.infos,    "Info",     "card--inf")}
    ${card(report.brokenLinks.length, "Broken links", report.brokenLinks.length > 0 ? "card--err" : "")}
    ${card(report.pagesFailed, "Failed pages", report.pagesFailed > 0 ? "card--err" : "")}
    ${report.summary.avgPerformanceScore != null ? card(report.summary.avgPerformanceScore, "Avg. Performance") : ""}
    ${report.summary.avgSeoScore         != null ? card(report.summary.avgSeoScore,         "Avg. SEO score")   : ""}
  </div>

  <!-- Technical SEO -->
  <section>
    <div class="sh">${icon(IC.shieldCheck, 13)} Technical SEO</div>
    <div class="panel">
      <table class="tbl">
        <thead><tr>
          <th style="width:160px">Check</th>
          <th style="width:60px;text-align:center">Pass</th>
          <th>Detail</th>
        </tr></thead>
        <tbody>
          ${techRow("HTTPS", tech.https,
            tech.https ? "Served over HTTPS" : "Site is not using HTTPS")}
          ${techRow("robots.txt", tech.robotsTxt.found,
            tech.robotsTxt.found
              ? `<a href="${escapeHtml(tech.robotsTxt.url)}" target="_blank" rel="noopener">${escapeHtml(tech.robotsTxt.url)}</a>`
              : "Not found at <code>/robots.txt</code>")}
          ${techRow("Sitemap", tech.sitemap.found,
            tech.sitemap.found
              ? `${tech.sitemap.urlCount} URL${tech.sitemap.urlCount !== 1 ? "s" : ""} — ${tech.sitemap.url
                  ? `<a href="${escapeHtml(tech.sitemap.url)}" target="_blank" rel="noopener">${escapeHtml(tech.sitemap.url)}</a>`
                  : ""}`
              : "No sitemap.xml found")}
          ${techRow("llms.txt", tech.llmsTxt.found,
            tech.llmsTxt.found
              ? `<a href="${escapeHtml(tech.llmsTxt.url)}" target="_blank" rel="noopener">${escapeHtml(tech.llmsTxt.url)}</a>`
              : "Not found at <code>/llms.txt</code>")}
          ${techRow("Root not blocked", !tech.robotsTxt.disallowsRoot,
            tech.robotsTxt.disallowsRoot
              ? "robots.txt is blocking the root URL — check your Disallow rules"
              : "Root URL is crawlable")}
        </tbody>
      </table>
    </div>
  </section>

  <!-- AI Crawler Access -->
  <section>
    <div class="sh">${icon(IC.bot, 13)} AI Crawler Access</div>
    <div class="panel">
      <div class="crawlers">${crawlersHtml}</div>
    </div>
  </section>

  ${hasDuplicates ? `
  <!-- Duplicate Content -->
  <section>
    <div class="sh">${icon(IC.layers, 13)} Duplicate Content</div>
    <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
      <div>
        <div style="font-size:12px;font-weight:600;color:var(--tx-2);margin-bottom:8px">Titles
          ${report.duplicateTitles.length > 0 ? `<span style="color:var(--wrn)">(${report.duplicateTitles.length})</span>` : ""}
        </div>
        <div class="panel">${dupHtml(report.duplicateTitles)}</div>
      </div>
      <div>
        <div style="font-size:12px;font-weight:600;color:var(--tx-2);margin-bottom:8px">Meta Descriptions
          ${report.duplicateMetaDescriptions.length > 0 ? `<span style="color:var(--wrn)">(${report.duplicateMetaDescriptions.length})</span>` : ""}
        </div>
        <div class="panel">${dupHtml(report.duplicateMetaDescriptions)}</div>
      </div>
    </div>
  </section>` : ""}

  ${report.brokenLinks.length > 0 ? `
  <!-- Broken Links -->
  <section>
    <div class="sh">${icon(IC.link2Off, 13)} Broken Links
      <span class="sh-count sh-count--err">${report.brokenLinks.length}</span>
    </div>
    <div class="panel">${brokenHtml}</div>
  </section>` : ""}

  <!-- Pages -->
  <section>
    <div class="sh" style="justify-content:space-between">
      <span style="display:flex;align-items:center;gap:7px">
        ${icon(IC.fileText, 13)} Pages
        <span style="font-size:11px;color:var(--tx-3);letter-spacing:0;text-transform:none;font-weight:400">(${report.pages.length})</span>
      </span>
      <span style="display:flex;gap:10px;letter-spacing:0;text-transform:none;font-weight:500;font-size:11.5px">
        ${pagesWithErrors > 0 ? `<span style="color:var(--err)">${pagesWithErrors} with errors</span>` : ""}
        ${pagesClean > 0 ? `<span style="color:var(--ok-tx)">${pagesClean} clean</span>` : ""}
      </span>
    </div>
    <div class="pages">${pagesHtml}</div>
  </section>

</div><!-- /wrap -->
</main>

<!-- ╔═ FOOTER ══════════════════════════════════════════════════════════════╗ -->
<footer class="footer">
  Generated by <strong>seosnap</strong> &middot;
  <a href="${escapeHtml(report.baseUrl)}" target="_blank" rel="noopener">${escapeHtml(report.baseUrl)}</a>
  &middot; ${escapeHtml(generated)}
</footer>

</body>
</html>`;

  await writeFile(outPath, html, "utf-8");
}
