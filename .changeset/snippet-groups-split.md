---
'svelte': patch
---

fix: give each render of a snippet, a component's children included, its own `bind:group` group when the binding depends on what the snippet declares
