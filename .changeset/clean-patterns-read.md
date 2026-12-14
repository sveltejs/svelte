---
'svelte': patch
---

fix: parse comments, strings and regular expressions containing brackets in `{#each}`, `{#await}`, `{@const}` and `{#snippet}` patterns, and keep optional markers in their types
