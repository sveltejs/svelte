---
'svelte': patch
---

fix: when migrating a component that uses `$$props`, read props from `props` inside `$state` initializers, once per variable, and by their exported name
