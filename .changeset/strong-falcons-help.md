---
"svelte": patch
---

fix: ignore `flushSync` in async mode at invalid positions and isolate nested effect flushes from earlier batches
