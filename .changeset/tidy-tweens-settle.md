---
'svelte': patch
---

fix: settle a tween's promise when a newer set supersedes it

The legacy `tweened()` store shares the same loop, so its promise settles the same way instead of hanging.
