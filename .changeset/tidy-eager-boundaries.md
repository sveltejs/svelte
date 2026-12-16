---
'svelte': patch
---

fix: retry failed `$state.eager` reads with the current render’s values while updates are pending
