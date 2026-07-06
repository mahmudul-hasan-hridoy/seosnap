import type { DuplicateGroup, PageResult } from "../types/index.js";

/**
 * Groups pages that share the same non-empty title (or meta description)
 * verbatim. Two+ pages in a group is a duplicate-content signal worth
 * flagging even though it's a site-wide issue rather than a per-page one.
 */
function findDuplicates(
  pages: PageResult[],
  extract: (page: PageResult) => string | null,
): DuplicateGroup[] {
  const valueToUrls = new Map<string, string[]>();

  for (const page of pages) {
    const value = extract(page);
    if (!value) continue;
    const normalized = value.trim();
    if (!normalized) continue;
    if (!valueToUrls.has(normalized)) valueToUrls.set(normalized, []);
    valueToUrls.get(normalized)!.push(page.url);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [value, urls] of valueToUrls) {
    if (urls.length > 1) duplicates.push({ value, urls });
  }
  return duplicates.sort((a, b) => b.urls.length - a.urls.length);
}

export function findDuplicateTitles(pages: PageResult[]): DuplicateGroup[] {
  return findDuplicates(pages, (p) => p.onPage?.title ?? null);
}

export function findDuplicateMetaDescriptions(
  pages: PageResult[],
): DuplicateGroup[] {
  return findDuplicates(pages, (p) => p.onPage?.metaDescription ?? null);
}
