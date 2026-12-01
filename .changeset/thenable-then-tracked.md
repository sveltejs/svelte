---
'svelte': patch
---

fix: track a thenable's `then` getter on every `await` in an expression, not only the first
