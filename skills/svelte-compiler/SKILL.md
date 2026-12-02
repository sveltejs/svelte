---
name: svelte-compiler
description: Use the svelte/compiler public API (compile, compileModule, parse, migrate, preprocess, print) and interpret compile options. Use when building tooling, analyzing .svelte source, or changing compiler behavior in this repo.
---

# `svelte/compiler` API

Import from `svelte/compiler`. Source of truth in this monorepo: `packages/svelte/src/compiler/index.js`. Reference docs: `documentation/docs/98-reference/21-svelte-compiler.md` and https://svelte.dev/docs/svelte/svelte-compiler.

## `compile(source, options)`

Compiles a `.svelte` component to a JS module.

```js
import { compile } from 'svelte/compiler';

const result = compile(source, {
	filename: 'App.svelte',
	generate: 'client', // or 'server'
	css: 'external', // default; or 'injected'
	dev: true,
	modernAst: true
});

result.js.code; // generated JavaScript
result.css?.code; // extracted CSS when css is 'external'
result.ast; // public AST (legacy unless modernAst: true)
result.warnings; // compile warnings
```

Important options (non-exhaustive):

- `generate`: `'client'` | `'server'`
- `runes`: force runes / legacy mode; otherwise inferred
- `css`: `'external'` | `'injected'`
- `hmr`, `dev`, `sourcemap`, `name`, `customElement`
- experimental flags as documented in types under `packages/svelte/types`

TypeScript in components is stripped by the compiler for type-only features; features that emit JS need a preprocessor (`vitePreprocess({ script: true })` in app projects).

## `compileModule(source, options)`

Compiles a `.svelte.js` module that uses runes into plain JavaScript. It expects JavaScript source — unlike `compile`, it does not parse or strip TypeScript. `.svelte.ts` modules must be transpiled to JS first (e.g. by Vite/esbuild, as `@sveltejs/vite-plugin-svelte` does) before calling `compileModule`.

```js
import { compileModule } from 'svelte/compiler';

const result = compileModule(source, { filename: 'counter.svelte.js' });
```

## `parse(source, options?)`

Returns the component AST without transforming.

```js
import { parse } from 'svelte/compiler';

const ast = parse(source, { modern: true, loose: false });
```

- `modern` defaults to `false` in Svelte 5 (will default to `true` in Svelte 6). Prefer `{ modern: true }` for new tooling.
- `loose: true` (since 5.13.0) tries to return an AST even for incomplete input.

Also available: `parseCss(source)` for stylesheets.

## Other exports

- `preprocess` — run preprocessors before compile
- `print` — print AST back to source (where supported)
- `migrate` — programmatic Svelte 4 → 5 source migration helper
- `VERSION` — package version string
- `walk` — deprecated; use `zimmerframe` or another walker on the AST

## App-level compile config

App projects configure the compiler via `svelte.config.js` (consumed by Vite / SvelteKit / tooling), not by calling `compile` directly. For a standalone Vite app, use `@sveltejs/vite-plugin-svelte`. New apps: `npx sv create`.

## When changing the compiler in this repo

1. Edit code under `packages/svelte/src/compiler/`.
2. Rebuild: `pnpm build` (or `pnpm dev` inside `packages/svelte` while iterating).
3. Run focused suites such as `pnpm test validator`, `pnpm test parser-modern`, `pnpm test snapshot`, `pnpm test runtime-runes`.
4. Update snapshots with `UPDATE_SNAPSHOTS=true pnpm test` when intentional.
5. Regenerate types with `pnpm generate:types` when public types change; add a changeset if `packages/svelte/src` behavior changes.
