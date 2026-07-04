export interface Robots {
  isAllowed(url: string, userAgent?: string): boolean | undefined;
  isDisallowed(url: string, userAgent?: string): boolean | undefined;
  getCrawlDelay(userAgent?: string): number | undefined;
  getSitemaps(): string[];
  getPreferredHost(): string | null;
}

export type Severity = "error" | "warning" | "info";

export interface Issue {
  code: string;
  severity: Severity;
  message: string;
  detail?: string;
}

export interface HeadingOutline {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface ImageInfo {
  src: string;
  alt: string | null;
  hasAlt: boolean;
}

export interface LinkInfo {
  href: string;
  resolvedUrl: string | null;
  text: string;
  isInternal: boolean;
  rel: string | null;
}

export interface HreflangEntry {
  lang: string;
  href: string;
}

export interface OnPageData {
  title: string | null;
  titleLength: number;
  metaDescription: string | null;
  metaDescriptionLength: number;
  h1s: string[];
  headingOutline: HeadingOutline[];
  images: ImageInfo[];
  wordCount: number;
  lang: string | null;
  viewportTag: string | null;
  canonical: string | null;
  robotsMeta: string | null;
  openGraph: Record<string, string>;
  structuredDataTypes: string[];
  hreflangs: HreflangEntry[];
}

export interface PerformanceData {
  performanceScore: number | null;
  seoScore: number | null;
  accessibilityScore: number | null;
  bestPracticesScore: number | null;
  lcpMs: number | null;
  clsScore: number | null;
  inpMs: number | null;
  fcpMs: number | null;
  ttfbMs: number | null;
  totalByteWeight: number | null;
  error?: string;
}

export interface PageResult {
  url: string;
  statusCode: number | null;
  redirectedTo: string | null;
  contentType: string | null;
  fetchError: string | null;
  depth: number;
  onPage: OnPageData | null;
  links: LinkInfo[];
  issues: Issue[];
  performance: PerformanceData | null;
  loadTimeMs: number | null;
}

export interface AiCrawlerRule {
  agent: string;
  allowed: boolean | null;
}

export interface SiteTechnicalData {
  robotsTxt: {
    found: boolean;
    url: string;
    sitemapUrls: string[];
    disallowsRoot: boolean;
  };
  sitemap: {
    found: boolean;
    url: string | null;
    urlCount: number;
    parseError: string | null;
  };
  https: boolean;
  aiCrawlers: AiCrawlerRule[];
  llmsTxt: {
    found: boolean;
    url: string;
  };
}

export interface BrokenLink {
  url: string;
  statusCode: number | null;
  foundOnPages: string[];
  error: string | null;
}

export interface DuplicateGroup {
  value: string;
  urls: string[];
}

export interface AuditReport {
  baseUrl: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  pagesCrawled: number;
  pagesFailed: number;
  maxDepth: number;
  pageLimit: number;
  technical: SiteTechnicalData;
  pages: PageResult[];
  brokenLinks: BrokenLink[];
  duplicateTitles: DuplicateGroup[];
  duplicateMetaDescriptions: DuplicateGroup[];
  summary: {
    totalIssues: number;
    errors: number;
    warnings: number;
    infos: number;
    avgPerformanceScore: number | null;
    avgSeoScore: number | null;
  };
}

export type CrawlMode = "links" | "sitemap";

export interface CrawlOptions {
  baseUrl: string;
  maxDepth: number;
  maxPages: number;
  concurrency: number;
  userAgent: string;
  respectRobots: boolean;
  timeoutMs: number;
  runLighthouse: boolean;
  includeExternalLinkCheck: boolean;
  mode: CrawlMode;
  maxRetries: number;
  requestDelayMs: number;
  signal?: AbortSignal;
}

export interface AuditConfig extends Omit<CrawlOptions, "baseUrl" | "signal"> {
  failOn: Severity | "none";
  quiet: boolean;
  json?: string;
  html?: string;
  markdown?: string;
}
