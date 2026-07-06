import * as cheerio from "cheerio";
import { checkLinkStatus } from "../utils/http.js";
import type {
  CookieSecurityIssue,
  ExposedPathCheck,
  Issue,
  PageSecurityData,
  SecurityHeaderCheck,
} from "../types/index.js";

/**
 * Security response headers worth checking on every crawled page. Each
 * entry pairs the header name with the issue emitted when it's missing.
 */
const SECURITY_HEADERS: Array<{
  header: string;
  code: string;
  message: string;
  fix: string;
}> = [
  {
    header: "content-security-policy",
    code: "missing-csp",
    message: "No Content-Security-Policy header.",
    fix: "Add a Content-Security-Policy header to reduce the impact of XSS by restricting which sources scripts/styles/etc. can load from.",
  },
  {
    header: "strict-transport-security",
    code: "missing-hsts",
    message: "No Strict-Transport-Security (HSTS) header.",
    fix: "Add Strict-Transport-Security: max-age=31536000; includeSubDomains so browsers always use HTTPS for this domain.",
  },
  {
    header: "x-content-type-options",
    code: "missing-x-content-type-options",
    message: "No X-Content-Type-Options header.",
    fix: "Add X-Content-Type-Options: nosniff to stop browsers from MIME-sniffing responses away from the declared content type.",
  },
  {
    header: "x-frame-options",
    code: "missing-x-frame-options",
    message:
      "No X-Frame-Options header (and no frame-ancestors CSP directive).",
    fix: "Add X-Frame-Options: DENY (or SAMEORIGIN), or a CSP frame-ancestors directive, to prevent clickjacking.",
  },
  {
    header: "referrer-policy",
    code: "missing-referrer-policy",
    message: "No Referrer-Policy header.",
    fix: "Add Referrer-Policy: strict-origin-when-cross-origin (or stricter) to limit referrer data leaked to other sites.",
  },
  {
    header: "permissions-policy",
    code: "missing-permissions-policy",
    message: "No Permissions-Policy header.",
    fix: "Add a Permissions-Policy header to explicitly disable browser features (camera, microphone, geolocation, etc.) the page doesn't use.",
  },
];

const EXPOSED_PATHS = [
  ".env",
  ".git/config",
  ".git/HEAD",
  "wp-config.php.bak",
  ".aws/credentials",
  "id_rsa",
];

/**
 * Checks a single page's response headers, HTML body, and cookies for
 * common security misconfigurations. Does not attempt any exploitation —
 * every check is a passive read of data already returned by a normal GET.
 */
export function analyzePageSecurity(
  headers: Record<string, string>,
  setCookieHeaders: string[],
  html: string | null,
  pageUrl: string,
): { security: PageSecurityData; issues: Issue[] } {
  const issues: Issue[] = [];

  // --- Security headers ---
  const headerChecks: SecurityHeaderCheck[] = [];
  const csp = headers["content-security-policy"] ?? null;
  for (const spec of SECURITY_HEADERS) {
    const value = headers[spec.header] ?? null;
    let present = value !== null;
    // frame-ancestors in CSP is an accepted substitute for X-Frame-Options.
    if (
      spec.header === "x-frame-options" &&
      !present &&
      csp &&
      /frame-ancestors/i.test(csp)
    ) {
      present = true;
    }
    headerChecks.push({ header: spec.header, present, value });
    if (!present) {
      issues.push({
        code: spec.code,
        category: "security",
        severity:
          spec.header === "content-security-policy" ||
          spec.header === "strict-transport-security"
            ? "warning"
            : "info",
        message: spec.message,
        fix: spec.fix,
      });
    }
  }

  // --- Server / technology header leakage ---
  const serverHeaderLeak = /\d/.test(headers["server"] ?? "")
    ? headers["server"]
    : null;
  if (serverHeaderLeak) {
    issues.push({
      code: "server-header-version-leak",
      category: "security",
      severity: "info",
      message: `Server header discloses version info: "${serverHeaderLeak}".`,
      fix: "Configure the web server to omit or generalize the Server header (e.g. remove the version number).",
    });
  }
  const poweredByHeaderLeak = headers["x-powered-by"] ?? null;
  if (poweredByHeaderLeak) {
    issues.push({
      code: "x-powered-by-leak",
      category: "security",
      severity: "info",
      message: `X-Powered-By header discloses the backend technology: "${poweredByHeaderLeak}".`,
      fix: "Disable the X-Powered-By header (e.g. app.disable('x-powered-by') in Express) to avoid advertising your stack to attackers.",
    });
  }

  // --- Cookie flags ---
  const cookies: CookieSecurityIssue[] = [];
  for (const setCookie of setCookieHeaders) {
    const nameMatch = /^([^=]+)=/.exec(setCookie);
    const name = nameMatch ? nameMatch[1].trim() : "unknown";
    const missingSecure = !/;\s*secure/i.test(setCookie);
    const missingHttpOnly = !/;\s*httponly/i.test(setCookie);
    const missingSameSite = !/;\s*samesite/i.test(setCookie);
    if (missingSecure || missingHttpOnly || missingSameSite) {
      cookies.push({ name, missingSecure, missingHttpOnly, missingSameSite });
    }
  }
  if (cookies.length > 0) {
    const flags = [
      cookies.some((c) => c.missingSecure) ? "Secure" : null,
      cookies.some((c) => c.missingHttpOnly) ? "HttpOnly" : null,
      cookies.some((c) => c.missingSameSite) ? "SameSite" : null,
    ].filter(Boolean);
    issues.push({
      code: "insecure-cookie-flags",
      category: "security",
      severity: "warning",
      message: `${cookies.length} cookie(s) missing recommended flag(s): ${flags.join(", ")}.`,
      detail: cookies.map((c) => c.name).join(", "),
      fix: "Set Secure, HttpOnly, and SameSite=Lax (or Strict) on cookies that don't need JS access, especially session/auth cookies.",
    });
  }

  // --- Mixed content (HTTP resources loaded from an HTTPS page) ---
  const mixedContentUrls: string[] = [];
  if (html && pageUrl.startsWith("https://")) {
    const $ = cheerio.load(html);
    $("img[src], script[src], link[rel=stylesheet][href], iframe[src]").each(
      (_, el) => {
        const src = $(el).attr("src") || $(el).attr("href") || "";
        if (src.startsWith("http://")) mixedContentUrls.push(src);
      },
    );
    if (mixedContentUrls.length > 0) {
      issues.push({
        code: "mixed-content",
        category: "security",
        severity: "warning",
        message: `${mixedContentUrls.length} resource(s) loaded over HTTP on an HTTPS page (mixed content).`,
        detail: mixedContentUrls.slice(0, 5).join(", "),
        fix: "Change these resource URLs to https:// (or protocol-relative //) so browsers don't block or warn about them.",
      });
    }
  }

  const security: PageSecurityData = {
    headers: headerChecks,
    mixedContentUrls,
    serverHeaderLeak,
    poweredByHeaderLeak,
    cookies,
  };

  return { security, issues };
}

/**
 * Site-wide security checks that only need to run once: probes a small,
 * fixed list of commonly-exposed sensitive paths. Uses HEAD/GET the same
 * way a browser would — no path traversal, fuzzing, or exploitation.
 *
 * Some sites (SPAs with a catch-all route, misconfigured servers) return
 * 200 for every path including ones that don't exist. To avoid flagging
 * those as false positives, we first probe a random, definitely-nonexistent
 * control path; if that also comes back 2xx, we skip the exposed-path
 * checks entirely rather than report noise.
 */
export async function analyzeSiteSecurity(
  baseUrl: string,
  userAgent: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<{ exposedPaths: ExposedPathCheck[]; issues: Issue[] }> {
  const origin = new URL(baseUrl).origin;
  const issues: Issue[] = [];

  const controlPath = `__seosnap_control_check_${Math.random().toString(36).slice(2)}__`;
  const { statusCode: controlStatus } = await checkLinkStatus(
    `${origin}/${controlPath}`,
    userAgent,
    timeoutMs,
    signal,
  );
  const controlIs2xx =
    controlStatus !== null && controlStatus >= 200 && controlStatus < 300;

  if (controlIs2xx) {
    // The server 200s everything (likely an SPA catch-all route) — exposed-path
    // checks would be unreliable, so report nothing rather than false-positive.
    return {
      exposedPaths: EXPOSED_PATHS.map((path) => ({
        path,
        exposed: false,
        statusCode: null,
      })),
      issues,
    };
  }

  const results = await Promise.all(
    EXPOSED_PATHS.map(async (path) => {
      const { statusCode } = await checkLinkStatus(
        `${origin}/${path}`,
        userAgent,
        timeoutMs,
        signal,
      );
      const exposed =
        statusCode !== null && statusCode >= 200 && statusCode < 300;
      return { path, exposed, statusCode };
    }),
  );

  for (const result of results) {
    if (result.exposed) {
      issues.push({
        code: "exposed-sensitive-path",
        category: "security",
        severity: "error",
        message: `Sensitive path publicly accessible: /${result.path} (HTTP ${result.statusCode}).`,
        fix: `Remove /${result.path} from the public web root, or block it at the server/reverse-proxy level.`,
      });
    }
  }

  return { exposedPaths: results, issues };
}
