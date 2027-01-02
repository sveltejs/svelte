---
'svelte': patch
---

fix: add missing `oncommand`, `onanimationcancel`, `onslotchange`, `onsecuritypolicyviolation`, `exportparts`, `shadowroot*` and `<input>` popover types to `svelte/elements`, and render `shadowroot*` as boolean attributes on the server and attach `onslotchange` handlers to custom element slots
