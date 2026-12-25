---
'svelte': patch
---

fix: defer zero-duration transitions so sibling/nested transitions measure an unmutated DOM. Zero-duration transitions (`!duration && !delay`) now apply their final styles and run their `tick` inside a microtask (as timed transitions already do) instead of synchronously; `flushSync` still runs them synchronously
