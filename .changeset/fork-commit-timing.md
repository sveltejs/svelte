---
'svelte': patch
---

fix: reject `fork().commit()` with `fork_timing` when called inside an effect or blocked flush context
