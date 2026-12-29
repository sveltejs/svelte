---
'svelte': patch
---

fix: use SameValueZero comparison in `SvelteMap.set` so re-setting `NaN` does not trigger spurious updates
