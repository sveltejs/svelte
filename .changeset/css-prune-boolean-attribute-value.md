---
'svelte': patch
---

fix: match valueless boolean attributes against their DOM string value in CSS pruning, and never match `[attr~=""]`, `[attr^=""]`, `[attr$=""]` or `[attr*=""]` with an empty value
