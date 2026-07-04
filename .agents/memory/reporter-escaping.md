---
name: Reporter output escaping rules
description: Escaping strategy for HTML and Markdown reporters to prevent injection
---

**HTML reporter (`src/reporters/file.ts`):**  
Every dynamic string from crawled data (URLs, content-type headers, issue messages, page titles, group values, broken link errors) must be passed through `escapeHtml()` before HTML interpolation. This includes response-header values like `page.contentType` which are remote-controlled.

**Markdown reporter (`src/reporters/markdown.ts`):**  
Three context-specific helpers — always pick by context:

| Context | Helper | What it sanitizes |
|---|---|---|
| Table cells | `mdCell(str)` | newlines→space, escapes `\|`, backtick, `<>` |
| Body / headings / list items | `mdText(str)` | backslash, markdown specials `*_[]()#>!~\|`, `<>`, newlines |
| Inline code spans `` `…` `` | `mdCode(str)` | replaces backticks with `'`, collapses newlines, then wraps in backticks |

For table cells that are also shown as code (e.g. URLs), apply both: `mdCode(mdCell(url))`.

**Why:** Crawled content (page titles, issue messages, agent names, URLs) can contain `|`, backticks, `<script>`, newlines. Without escaping these break table structure or inject content into Markdown/HTML renderers.

**How to apply:** Audit every `${}` interpolation against these rules when editing either reporter. The code-review agent checks for this — it's a blocking issue.
