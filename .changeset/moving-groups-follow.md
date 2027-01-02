---
'svelte': patch
---

fix: group the `bind:group` inputs of an `{#each}` by what they are bound to, rather than by an index that changes when a keyed block moves its items
