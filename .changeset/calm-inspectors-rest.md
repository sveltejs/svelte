---
'svelte': patch
---

fix: prevent `$inspect` from rerunning itself when its expression writes to state it creates
