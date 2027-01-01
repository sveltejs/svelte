---
'svelte': patch
---

fix: respect the `i` flag when pruning `[class~="..."]` selectors against `class:` directives, using ASCII-only case folding
