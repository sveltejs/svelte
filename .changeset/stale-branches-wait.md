---
"svelte": patch
---

fix: don't re-run effects in an outgoing `{#if}` branch when a later update to the same state lands while the new branch is pending
