---
'svelte': patch
---

fix: stop every earlier `tweened` store animation when a new one starts, including one still running behind a delayed animation
