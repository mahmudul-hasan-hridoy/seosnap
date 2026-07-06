import { readFile, writeFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import type { AuditConfig } from "./types/index.js";

export const CONFIG_FILENAMES = ["seosnap.config.json", ".seosnaprc.json", ".seosnaprc"];

export const DEFAULT_CONFIG: AuditConfig = {
  maxDepth: 2,
  maxPages: 50,
  concurrency: 5,
  userAgent: "seosnap/1.0 (+https://github.com/)",
  respectRobots: true,
  timeoutMs: 15000,
  runLighthouse: true,
  includeExternalLinkCheck: false,
  mode: "links",
  maxRetries: 2,
  requestDelayMs: 0,
  checks: {
    seo: true,
    performance: true,
    security: true,
    agentReadiness: true,
  },
  failOn: "error",
  quiet: false,
  formats: ["console"],
};

/** Looks for a config file in the current working directory using the conventional filenames. */
export async function findConfigFile(cwd: string = process.cwd()): Promise<string | null> {
  for (const filename of CONFIG_FILENAMES) {
    const candidate = resolve(cwd, filename);
    try {
      await access(candidate);
      return candidate;
    } catch {
      // not found, try next
    }
  }
  return null;
}

export async function loadConfigFile(path: string): Promise<Partial<AuditConfig>> {
  const raw = await readFile(path, "utf-8");
  try {
    return JSON.parse(raw) as Partial<AuditConfig>;
  } catch (err) {
    throw new Error(`Failed to parse config file at ${path}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** Merges defaults, an optional config file, and CLI overrides, in that priority order (later wins). */
export function mergeConfig(
  base: AuditConfig,
  fileConfig: Partial<AuditConfig>,
  cliOverrides: Partial<AuditConfig>
): AuditConfig {
  return {
    ...base,
    ...fileConfig,
    ...cliOverrides,
    checks: {
      ...base.checks,
      ...fileConfig.checks,
      ...cliOverrides.checks,
    },
  };
}

export async function writeDefaultConfigFile(path: string): Promise<void> {
  const template = {
    $schema: "https://raw.githubusercontent.com/anthropics/seosnap/main/schema.json",
    maxDepth: DEFAULT_CONFIG.maxDepth,
    maxPages: DEFAULT_CONFIG.maxPages,
    concurrency: DEFAULT_CONFIG.concurrency,
    timeoutMs: DEFAULT_CONFIG.timeoutMs,
    respectRobots: DEFAULT_CONFIG.respectRobots,
    runLighthouse: DEFAULT_CONFIG.runLighthouse,
    includeExternalLinkCheck: DEFAULT_CONFIG.includeExternalLinkCheck,
    mode: DEFAULT_CONFIG.mode,
    maxRetries: DEFAULT_CONFIG.maxRetries,
    requestDelayMs: DEFAULT_CONFIG.requestDelayMs,
    checks: DEFAULT_CONFIG.checks,
    failOn: DEFAULT_CONFIG.failOn,
    formats: DEFAULT_CONFIG.formats,
    userAgent: DEFAULT_CONFIG.userAgent,
  };
  await writeFile(path, JSON.stringify(template, null, 2) + "\n", "utf-8");
}
