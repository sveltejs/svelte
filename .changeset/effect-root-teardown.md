---
'svelte': patch
---

fix: prevent an effect teardown from running twice when it destroys its own root
