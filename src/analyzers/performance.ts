import type { PerformanceData } from "../types/index.js";

// Lighthouse and chrome-launcher are loaded dynamically because they pull in
// a Chrome binary dependency that we only want to pay for when performance
// auditing is actually enabled (it's the slowest, heaviest part of the audit).

interface ChromeInstance {
  port: number;
  kill: () => Promise<void>;
}

let sharedChrome: ChromeInstance | null = null;

async function getChrome(): Promise<ChromeInstance> {
  if (sharedChrome) return sharedChrome;

  const chromeLauncher = await import("chrome-launcher");

  const chrome = await chromeLauncher.launch({
    chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
  });

  const instance: ChromeInstance = {
    port: chrome.port,
    kill: async () => {
      chrome.kill();
    },
  };

  sharedChrome = instance;
  return instance;
}

export async function closeSharedChrome(): Promise<void> {
  if (sharedChrome) {
    await sharedChrome.kill();
    sharedChrome = null;
  }
}

export async function analyzePerformance(
  url: string,
): Promise<PerformanceData> {
  const empty: PerformanceData = {
    performanceScore: null,
    seoScore: null,
    accessibilityScore: null,
    bestPracticesScore: null,
    lcpMs: null,
    clsScore: null,
    inpMs: null,
    fcpMs: null,
    ttfbMs: null,
    totalByteWeight: null,
  };

  try {
    const chrome = await getChrome();
    const lighthouseModule = await import("lighthouse");
    const lighthouse = lighthouseModule.default;

    const result = await lighthouse(
      url,
      {
        port: chrome.port,
        onlyCategories: [
          "performance",
          "seo",
          "accessibility",
          "best-practices",
        ],
        output: "json",
        logLevel: "error",
      },
      undefined,
    );

    if (!result?.lhr) {
      return { ...empty, error: "Lighthouse returned no report." };
    }

    const lhr = result.lhr;
    const audits = lhr.audits;

    return {
      performanceScore:
        lhr.categories.performance?.score != null
          ? Math.round(lhr.categories.performance.score * 100)
          : null,
      seoScore:
        lhr.categories.seo?.score != null
          ? Math.round(lhr.categories.seo.score * 100)
          : null,
      accessibilityScore:
        lhr.categories.accessibility?.score != null
          ? Math.round(lhr.categories.accessibility.score * 100)
          : null,
      bestPracticesScore:
        lhr.categories["best-practices"]?.score != null
          ? Math.round(lhr.categories["best-practices"].score * 100)
          : null,
      lcpMs: audits["largest-contentful-paint"]?.numericValue ?? null,
      clsScore: audits["cumulative-layout-shift"]?.numericValue ?? null,
      inpMs: audits["interaction-to-next-paint"]?.numericValue ?? null,
      fcpMs: audits["first-contentful-paint"]?.numericValue ?? null,
      ttfbMs: audits["server-response-time"]?.numericValue ?? null,
      totalByteWeight: audits["total-byte-weight"]?.numericValue ?? null,
    };
  } catch (err) {
    return {
      ...empty,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
