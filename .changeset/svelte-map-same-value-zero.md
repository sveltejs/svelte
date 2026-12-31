---
'svelte': patch
---

fix: use `Object.is` in `SvelteMap.set` so re-setting `NaN` does not trigger spurious updates while `-0`/`+0` changes still notify
