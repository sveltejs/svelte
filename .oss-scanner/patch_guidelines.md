# How we would like patches made

## Size and scope of a fix

- Fix the root cause cleanly and check sibling paths. In particular, when fixing escaping, attribute, spread, or hydration bugs, check both SSR (`packages/svelte/src/internal/server/`) and client (`packages/svelte/src/internal/client/`) paths so behavior stays consistent.
- Keep patches minimal and focused: avoid unrelated refactoring, renaming, or reformatting.
- Do not add new dependencies.
- Keep runtime performance and bundle size in mind on hot paths (SSR string rendering, DOM updates, attribute setters) and preserve treeshakeability (`packages/svelte/scripts/check-treeshakeability.js`).

## Code style

- Library source files under `packages/svelte/src/` are JavaScript with JSDoc TypeScript annotations (`.js`), not `.ts`. Test files are TypeScript (`.ts`).
- Follow Svelte's naming convention (`snake_case` for internal identifiers, enforced by `lube/svelte-naming-convention`).
- Never import compiler modules (`../compiler/` or `#compiler`) from runtime code (enforced by the `no_compiler_imports` ESLint rule).
- Do not leave `console.*` calls in library source (`no-console` ESLint rule).
- Match the repository formatter (`.oxfmtrc.jsonc`: tabs, single quotes, no trailing commas) by running `pnpm format` (which runs `rsvelte format`).
- Keep comments brief and only where the reasoning is non-obvious. Do not add author tags or AI attribution.

## Tests

- Include a regression test that fails before the fix and passes after it in the appropriate suite under `packages/svelte/tests/` (such as `server-side-rendering`, `hydration`, `runtime-runes`, or `runtime-browser`) or a co-located `*.test.ts` unit test.
- Follow the test conventions in `AGENTS.md`: prefer `<script lang="ts">`, keep sample tests self-contained in a single `main.svelte` where possible, avoid unnecessary props/exports, and assert via `<output>` when testing DOM state.
- Verify the patch with the affected test suite (`pnpm test <suite>`), `pnpm build`, `pnpm -r check`, and `pnpm lint`.

## Branch and commit message

- Target the `main` branch.
- Use conventional commit prefixes matching Svelte's PR template (`fix: <what changed>`).
- Do not add a changeset file under `.changeset/` unless requested; maintainers handle release changesets during advisory publication.
