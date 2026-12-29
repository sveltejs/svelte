---
'svelte': patch
---

fix: avoid counting the same async work multiple times in `$effect.pending()` during initialization
