---
'svelte': patch
---

fix: allow `bind:checked` and `bind:files` on an `<input>` whose `type` is supplied by a spread attribute, and keep changes made before hydration on such bindings when the input has a spread, and no longer keep the server-rendered `checked` attribute when a spread has `defaultChecked: undefined`
