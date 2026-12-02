---
name: svelte-contribute
description: Contribute to the sveltejs/svelte monorepo — install, build, lint, typecheck, write and run tests, and follow PR conventions. Use when changing this repository or adding tests.
---

# Contributing to sveltejs/svelte

Follow `CONTRIBUTING.md` and `AGENTS.md`. Open PRs against `main`. Prefer small, focused changes.

## Setup

```sh
pnpm install
pnpm playwright install chromium   # needed for many browser tests
pnpm build                         # build workspace packages
```

Package under test is almost always `packages/svelte`. Iterate with `pnpm dev` inside that package when working on the compiler UMD build.

## Lint, format, types

```sh
pnpm lint                          # eslint + rsvelte format --check
pnpm format                        # rsvelte format
pnpm check                         # builds svelte then typechecks workspace
```

Code conventions: `snake_case` for internal names; `camelCase` for public API. After public API / type changes in `packages/svelte`, run `pnpm generate:types` and `npx changeset` when a release bump is needed.

## Tests

All samples live under `packages/svelte/tests` (suites also wired from the repo root via `pnpm test`).

```sh
pnpm test                          # full suite
pnpm test runtime-runes            # most common for reactivity / components
pnpm test validator -t a11y-alt-text
FILTER=a11y-alt-text pnpm test validator
UPDATE_SNAPSHOTS=true pnpm test   # refresh parser/snapshot expectations
NO_COMPILE_CACHE=true pnpm test    # force recompile of runtime samples
```

`runtime-runes` / `runtime-legacy` are sharded; a single shard: `pnpm test --project "runtime-runes (2/4)"`.

### Writing `runtime-runes` samples

Prefer one portable `main.svelte` with `<script lang="ts">`. Drive state with buttons/inputs rather than exported props when possible. Put asserted markup in `<output>`:

```svelte
<script lang="ts">
	let count = $state(0);
</script>

<button onclick={() => count++}>increment</button>
<output>{count}</output>
```

In the test harness, grab output with `const [output] = target.querySelectorAll('output')` and `assert.htmlEqual(output.innerHTML, ...)`.

## Docs

User-facing docs are Markdown under `documentation/docs/`. Keep examples accurate for Svelte 5. Internals notes live under `documentation/internals/`.

## PR checklist (from `.github/PULL_REQUEST_TEMPLATE.md`)

- Title prefix: `feat:`, `fix:`, `chore:`, or `docs:`
- Describe the problem and test plan
- `pnpm test` and `pnpm lint` pass
- Changeset if you changed `packages/svelte/src`
- Large features should go through https://github.com/sveltejs/rfcs first

Agent tip: for performance work, use the `performance-investigation` skill (`pnpm bench:compare`).
