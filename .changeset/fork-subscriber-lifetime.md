---
'svelte': patch
---

fix: keep `createSubscriber` subscriptions alive while a fork or the committed view still uses them
