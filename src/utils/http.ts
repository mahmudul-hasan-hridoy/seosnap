/**
 * Thin wrapper around Node's built-in global `fetch` (available in Node 18+).
 * We use the platform fetch rather than a dependency because it gives us
 * `response.url` / `response.redirected` for free, which undici's low-level
 * `request()` does not expose through a stable public API.
 */

export interface FetchResult {
  ok: boolean;
  statusCode: number | null;
  contentType: string | null;
  body: string | null;
  redirectedTo: string | null;
  error: string | null;
  loadTimeMs: number;
  attempts: number;
  headers: Record<string, string>;
  setCookieHeaders: string[];
}

export interface FetchOptions {
  timeoutMs: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Errors worth retrying: network failures, timeouts, and 429/5xx responses. Not 4xx client errors. */
function isRetryable(statusCode: number | null, errored: boolean): boolean {
  if (errored) return true;
  if (statusCode === null) return true;
  if (statusCode === 429) return true;
  if (statusCode >= 500 && statusCode < 600) return true;
  return false;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

/** Combines a per-request timeout signal with an optional external (e.g. Ctrl+C) abort signal. */
function withTimeout(timeoutMs: number, external?: AbortSignal): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("Timeout", "TimeoutError")), timeoutMs);
  const onExternalAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener("abort", onExternalAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cancel: () => {
      clearTimeout(timer);
      external?.removeEventListener("abort", onExternalAbort);
    },
  };
}

export async function fetchPage(url: string, userAgent: string, opts: FetchOptions): Promise<FetchResult> {
  const start = Date.now();
  const maxRetries = opts.maxRetries ?? 0;
  let attempt = 0;
  let lastResult: FetchResult | null = null;

  while (attempt <= maxRetries) {
    attempt++;
    if (opts.signal?.aborted) {
      return {
        ok: false,
        statusCode: null,
        contentType: null,
        body: null,
        redirectedTo: null,
        error: "Aborted",
        loadTimeMs: Date.now() - start,
        attempts: attempt,
        headers: {},
        setCookieHeaders: [],
      };
    }

    const { signal, cancel } = withTimeout(opts.timeoutMs, opts.signal);
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "user-agent": userAgent,
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        signal,
      });

      const contentType = res.headers.get("content-type");
      const isText =
        typeof contentType === "string" &&
        (contentType.includes("text/html") || contentType.includes("xml") || contentType.includes("text/plain"));

      const body = isText ? await res.text() : (await res.arrayBuffer(), null);

      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      // getSetCookie() is available on Node's global fetch (undici) since Node 18.14+;
      // Headers.get('set-cookie') would incorrectly join multiple cookies into one string.
      const setCookieHeaders =
        typeof (res.headers as { getSetCookie?: () => string[] }).getSetCookie === "function"
          ? (res.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
          : [];

      lastResult = {
        ok: res.ok,
        statusCode: res.status,
        contentType,
        body,
        redirectedTo: res.redirected && res.url !== url ? res.url : null,
        error: null,
        loadTimeMs: Date.now() - start,
        attempts: attempt,
        headers,
        setCookieHeaders,
      };

      if (!isRetryable(res.status, false) || attempt > maxRetries) {
        return lastResult;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError" && opts.signal?.aborted) {
        return {
          ok: false,
          statusCode: null,
          contentType: null,
          body: null,
          redirectedTo: null,
          error: "Aborted",
          loadTimeMs: Date.now() - start,
          attempts: attempt,
          headers: {},
          setCookieHeaders: [],
        };
      }
      lastResult = {
        ok: false,
        statusCode: null,
        contentType: null,
        body: null,
        redirectedTo: null,
        error: err instanceof Error ? err.message : String(err),
        loadTimeMs: Date.now() - start,
        attempts: attempt,
        headers: {},
        setCookieHeaders: [],
      };
    } finally {
      cancel();
    }

    if (attempt > maxRetries) break;
    // Exponential backoff with jitter: 300ms, 900ms, 2100ms...
    const backoffMs = 300 * Math.pow(3, attempt - 1) + Math.random() * 200;
    try {
      await sleep(backoffMs, opts.signal);
    } catch {
      break; // aborted while waiting to retry
    }
  }

  return lastResult!;
}

/** Lightweight HEAD-first check used for link validation (falls back to GET if HEAD isn't allowed). */
export async function checkLinkStatus(
  url: string,
  userAgent: string,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<{ statusCode: number | null; error: string | null }> {
  const { signal: headSignal, cancel: cancelHead } = withTimeout(timeoutMs, signal);

  try {
    let res: Response;
    try {
      res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        headers: { "user-agent": userAgent },
        signal: headSignal,
      });
      await res.arrayBuffer();
    } finally {
      cancelHead();
    }

    if (res.status === 405 || res.status === 501) {
      const { signal: getSignal, cancel: cancelGet } = withTimeout(timeoutMs, signal);
      try {
        res = await fetch(url, {
          method: "GET",
          redirect: "follow",
          headers: { "user-agent": userAgent },
          signal: getSignal,
        });
        await res.arrayBuffer();
      } finally {
        cancelGet();
      }
    }

    return { statusCode: res.status, error: null };
  } catch (err) {
    return { statusCode: null, error: err instanceof Error ? err.message : String(err) };
  }
}
