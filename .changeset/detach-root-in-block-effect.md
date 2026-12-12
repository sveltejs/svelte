---
'svelte': patch
---

fix: detach nested `$effect.root` instead of destroying it when a block effect re-runs
