---
'svelte': patch
---

fix: pass `+0` to the `SvelteMap.getOrInsertComputed` callback for a `-0` key
