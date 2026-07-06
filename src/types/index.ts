export type { Robots } from "robots-parser";

export type Severity = "error" | "warning" | "info";

export type IssueCategory =
  | "seo"
  | "performance"
  | "security"
  | "agent-readiness";

export interface Issue {
  code: string;
  category: IssueCategory;
  severity: Severity;
  message: string;
  detail?: string;
  /** Concrete, actionable remediation — what to change and, where useful, how. */
  fix?: string;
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

export interface SecurityHeaderCheck {
  header: string;
  present: boolean;
  value: string | null;
}

export interface CookieSecurityIssue {
  name: string;
  missingSecure: boolean;
  missingHttpOnly: boolean;
  missingSameSite: boolean;
}

export interface ExposedPathCheck {
  path: string;
  exposed: boolean;
  statusCode: number | null;
}

export interface PageSecurityData {
  headers: SecurityHeaderCheck[];
  mixedContentUrls: string[];
  serverHeaderLeak: string | null;
  poweredByHeaderLeak: string | null;
  cookies: CookieSecurityIssue[];
}

export interface SiteSecurityData {
  exposedPaths: ExposedPathCheck[];
  tlsValid: boolean | null;
}

export interface AgentReadinessData {
  score: number;
  hasLlmsTxt: boolean;
  aiCrawlersAllowedCount: number;
  aiCrawlersTotalCount: number;
  hasStructuredData: boolean;
  cleanSemanticHeadings: boolean;
  hasCanonical: boolean;
  textToCodeRatioOk: boolean;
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
  security: PageSecurityData | null;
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
  security: SiteSecurityData;
  agentReadiness: AgentReadinessData;
  pages: PageResult[];
  /** Issues that apply to the site as a whole rather than any single crawled page (e.g. exposed sensitive paths). */
  siteIssues: Issue[];
  brokenLinks: BrokenLink[];
  duplicateTitles: DuplicateGroup[];
  duplicateMetaDescriptions: DuplicateGroup[];
  summary: {
    totalIssues: number;
    errors: number;
    warnings: number;
    infos: number;
    byCategory: Record<
      IssueCategory,
      { errors: number; warnings: number; infos: number }
    >;
    avgPerformanceScore: number | null;
    avgSeoScore: number | null;
  };
}

export type CrawlMode = "links" | "sitemap";

export type OutputFormat =
  | "console"
  | "json"
  | "html"
  | "markdown"
  | "text"
  | "llm"
  | "xml";

export interface CheckToggles {
  seo: boolean;
  performance: boolean;
  security: boolean;
  agentReadiness: boolean;
}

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
  checks: CheckToggles;
  signal?: AbortSignal;
}

export interface AuditConfig extends Omit<CrawlOptions, "baseUrl" | "signal"> {
  failOn: Severity | "none";
  quiet: boolean;
  formats: OutputFormat[];
  json?: string;
  html?: string;
  markdown?: string;
  text?: string;
  llm?: string;
  xml?: string;
}
