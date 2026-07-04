---
name: robots-parser NodeNext import fix
description: How to import robots-parser correctly under NodeNext moduleResolution in TypeScript
---

The `robots-parser` package has a malformed type declaration (`declare module 'robots-parser';` with no body), which causes TypeScript under `moduleResolution: NodeNext` to reject it as non-callable.

**Fix:** Use a CJS/ESM interop shim in each file that imports it:

```typescript
import _robotsParser from "robots-parser";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const robotsParser = ((_robotsParser as any).default ?? _robotsParser) as (url: string, robotstxt: string) => Robots;
```

**Why:** The module is CJS and may or may not expose `.default` depending on the runtime. The shim handles both shapes while keeping TypeScript happy. The local `Robots` interface in `src/types/index.ts` is used as the return type cast so downstream code stays typed.

**How to apply:** Wherever `robots-parser` is imported in this project — currently `src/analyzers/technical.ts`, `src/crawler/crawl.ts`, `src/crawler/crawlFromSitemap.ts`.
