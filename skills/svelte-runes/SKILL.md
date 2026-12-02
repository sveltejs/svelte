---
name: svelte-runes
description: Write correct Svelte 5 runes and components ($state, $derived, $effect, $props, $bindable, snippets). Use when building or editing .svelte / .svelte.js / .svelte.ts files, migrating from Svelte 4, or explaining Svelte 5 reactivity.
---

# Svelte 5 runes

Runes are compiler keywords (not importable values). They are valid in `.svelte`, `.svelte.js`, and `.svelte.ts` files. Prefer runes mode for new code. Docs live under `documentation/docs/02-runes/` and https://svelte.dev/docs/svelte.

## Core runes

### `$state` — reactive state

```svelte
<script>
	let count = $state(0);
</script>

<button onclick={() => count++}>clicks: {count}</button>
```

- Arrays/plain objects become deep state proxies; class instances are not proxied — put `$state` on fields instead.
- Destructuring a reactive value breaks reactivity for the extracted bindings.
- Use `$state.raw(...)` when you need a non-proxied value; use `$state.snapshot(value)` for a plain clone.

### `$derived` / `$derived.by` — pure computed values

```js
let doubled = $derived(count * 2);
let total = $derived.by(() => numbers.reduce((a, n) => a + n, 0));
```

Prefer `$derived` over `$effect` for anything that is just a value computed from other state. Do not write state inside derived expressions.

### `$effect` — browser side effects

Runs after mount / DOM updates, tracks dependencies at runtime, can return a teardown. Prefer not updating state inside effects (risk of loops). Prefer `$derived`, event handlers, or `untrack` alternatives when possible. Effects do not run during SSR.

### `$props` / `$bindable`

```svelte
<script>
	let { value = $bindable(''), children } = $props();
</script>

{@render children?.()}
```

- All props come from one `$props()` destructure (not `export let`).
- Props are not bindable unless wrapped in `$bindable(...)`.
- Component children content is the reserved `children` snippet prop; render with `{@render children()}`.

## Events and DOM

In runes mode use property callbacks (`onclick={...}`), not `on:click`. Use `bind:value` / `bind:this` as usual. Attachments replace many action use-cases: see `use:` / `{@attach ...}` docs under `documentation/docs/03-template-syntax/`.

## Imperative API (apps)

```js
import { mount, unmount, hydrate, flushSync } from 'svelte';
import { render } from 'svelte/server';

const app = mount(App, { target: document.querySelector('#app'), props: { ... } });
unmount(app, { outro: true });
```

`new App(...)` is legacy. In tests, call `flushSync()` when you need effects / DOM updates to flush synchronously.

## Migration from Svelte 4

| Svelte 4                | Svelte 5                   |
| ----------------------- | -------------------------- |
| top-level `let`         | `$state`                   |
| `$: double = count * 2` | `$derived(count * 2)`      |
| `$: { sideEffect() }`   | `$effect(() => { ... })`   |
| `export let foo`        | `let { foo } = $props()`   |
| slots                   | snippets + `{@render ...}` |
| `on:click`              | `onclick`                  |

Automated assist: `npx sv migrate svelte-5` (see migration guide). You can mix legacy and runes components during migration.

## Getting started (apps)

```sh
npx sv create myapp
cd myapp
npm install
npm run dev
```

Type-check apps with `npx sv check`. Use `<script lang="ts">` for type-only TypeScript in components.
