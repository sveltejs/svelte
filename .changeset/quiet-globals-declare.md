---
'svelte': patch
---

fix: strip ambient TypeScript declarations such as `declare global {...}`, and report `import x = ...` and `export = ...` instead of emitting invalid JavaScript
