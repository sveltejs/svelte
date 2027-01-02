---
'svelte': patch
---

perf: reuse reaction marks only for consecutive writes to the same source before a flush when `experimental.async` is disabled
