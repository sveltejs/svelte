---
'svelte': patch
---

perf: avoid repeated dependency checks when reading shared disconnected deriveds and avoid allocating a Set for effect self-invalidation
