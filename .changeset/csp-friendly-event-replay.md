---
'svelte': patch
---

fix: avoid inline `onload` and `onerror` handlers during server rendering when `csp.hash` or `csp.nonce` is set
