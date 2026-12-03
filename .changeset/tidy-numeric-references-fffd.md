---
'svelte': patch
---

fix: decode illegal numeric character references (NUL, surrogates, above U+10FFFF) as U+FFFD
