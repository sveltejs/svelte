---
'svelte': patch
---

fix: avoid effect loops through unchanged deriveds and stale derived reads after writes during async batch evaluation
