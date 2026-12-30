---
'svelte': patch
---

fix: avoid infinite loop when an effect writes to a binding that mutates an object in a legacy component
