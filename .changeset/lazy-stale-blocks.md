---
'svelte': patch
---

fix: don't run queued effects inside branches that a teardown or an earlier effect removes
