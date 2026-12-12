---
'svelte': patch
---

fix: prevent branch traversal markers from leaking across flushes and keep detached `$effect.root`s updating
