---
'svelte': patch
---

fix: roll back a store subscription whose initial subscriber call throws, instead of leaking it
