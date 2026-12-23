---
title: Browser support
---

The table below shows the minimum browser versions Svelte is expected to work in, derived from the browser APIs used by Svelte's internal code.

@include .generated/browser-support.md

This table only covers Svelte itself. It does not include [SvelteKit](/docs/kit), other Svelte libraries, or your own code.

## Exceptions

A few Svelte features require a higher minimum browser version. You'll only need to take the following table into consideration if you use these specific features.

@include .generated/browser-support-features.md

## Supporting older browsers

While older browsers (such as those in smart TVs) are not officially supported, you can generally get things working with polyfills and elbow grease.

Try adding [`@vitejs/plugin-legacy`](https://npmx.dev/package/@vitejs/plugin-legacy) to your Vite config, polyfilling newer DOM APIs ([`after`](https://developer.mozilla.org/en-US/docs/Web/API/Element/after), [`append`](https://developer.mozilla.org/en-US/docs/Web/API/Element/append), [`before`](https://developer.mozilla.org/en-US/docs/Web/API/Element/before), [`prepend`](https://developer.mozilla.org/en-US/docs/Web/API/Element/prepend), [`remove`](https://developer.mozilla.org/en-US/docs/Web/API/Element/remove), [`replaceWith`](https://developer.mozilla.org/en-US/docs/Web/API/Element/replaceWith)), and adding `globalThis.customElements ??= undefined` before importing your Svelte components.
