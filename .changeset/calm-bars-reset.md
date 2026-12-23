---
'svelte': patch
---

fix: remove the `value` attribute of `<progress>`, `<meter>` and `<li>` when the value is null or undefined instead of setting it to `0`
