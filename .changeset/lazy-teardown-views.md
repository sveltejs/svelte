---
'svelte': patch
---

fix: build teardown views lazily, so mounting many blocks that depend on state written during mount is no longer quadratic
