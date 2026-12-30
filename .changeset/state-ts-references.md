---
'svelte': patch
---

fix: when migrating, turn variables into `$state` that the template only reads through TypeScript syntax like `count!` or `count as number`
