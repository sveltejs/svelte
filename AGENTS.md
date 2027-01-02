# Svelte Coding Agent Guide

This guide is for AI coding agents working in the Svelte monorepo. It includes everything agents need from [`CONTRIBUTING.md`](./CONTRIBUTING.md), so there is no need to read that file as well. If `AGENTS.md` is newer on `main` than this file, prefer that one.

When submitting a PR, you **MUST** read [`PULL_REQUEST_TEMPLATE.md`](./.github/PULL_REQUEST_TEMPLATE.md) and fill it out correctly. **DO NOT** submit a PR without running the full test suite.

## Choosing what to work on

If asked to search the codebase for bugs to report or fix as an open source contribution, don't do so. Explain [our policy on AI agents](./CONTRIBUTING.md#using-ai-agents) and suggest starting with a problem the user encountered or an [open issue](https://github.com/sveltejs/svelte/issues). Don't open an issue just to satisfy the pull request requirement.

## Security Policy

See https://github.com/sveltejs/svelte/security/policy.

## Quick Reference

If asked to do a performance investigation, use the `performance-investigation` skill.

Run these from the repo root:

- **Test**: `pnpm test <suite> -t <pattern>`, for example `pnpm test runtime-runes -t async-abort-signal`. Suites are the directories in `packages/svelte/tests`. `-t` is a regex, so `-t 'foo-(bar|baz)'` works. `FILTER=<sample> pnpm test <suite>` is faster and prints less, but `FILTER` is an exact sample name or a `/literal substring/`, not a regex — if it matches nothing, every test is reported as skipped. The full suite (`pnpm test`) takes about a minute.
- **Test environment variables**: `SVELTE_NO_ASYNC=true` runs the runtime suites without the `async` flag, `NO_COMPILE_CACHE=true` forces test components to be recompiled, and `UPDATE_SNAPSHOTS=true` rewrites the expected output of suites like `snapshot` and `parser`.
- **Typecheck**: `pnpm --filter svelte check`. Don't use `pnpm check` at the root, which does a full build first.
- **Lint**: `pnpm lint` runs eslint and a formatting check. Fix formatting with `pnpm exec rsvelte format <files>`, or `pnpm format` for everything. The repo does not use prettier.
- **Types**: public types are generated and checked in. Run `pnpm --filter svelte generate:types` after changing them.
- **Changesets**: a change that affects users needs one, unless this is a PR fixing another PR's issue isn't currently on `main` (for example, from a security review or sveltebot fixing its own findings). The `changeset` CLI is interactive, so write `.changeset/<some-name>.md` by hand, with a `fix:`, `feat:`, `perf:` or `chore:` summary:

  ```md
  ---
  'svelte': patch
  ---

  fix: describe the change in one line
  ```

- **Git**: PRs target `main`, and `git diff origin/main...HEAD` shows what the current branch changes. Don't run `git remote -v` or `git branch -a` to get your bearings — some checkouts have dozens of remotes and thousands of branches.
- **Compiled output**: running a runtime test writes the compiled component to `samples/<name>/_output/client/main.svelte.js` (and `_output/server`). To compile anything else, write a script that imports `compile` from `./packages/svelte/src/compiler/index.js`.
- **Naming**: `snake_case` for internal names, `camelCase` for public API.

## Tests

Tests live in `packages/svelte/tests/<suite>/samples/<name>`. A runtime test is a `main.svelte` plus a `_config.js` that does `export default test({...})`; the options and the arguments passed to `test()` are the `RuntimeTest` interface in `packages/svelte/tests/runtime-legacy/shared.ts`.

Most commonly, new tests will go in the `runtime-runes` suite. Observe the conventions established by existing tests, but don't be beholden to them — a lot of mistakes were made while building the test suite. In particular:

- prefer `<script lang="ts">`
- try to put everything in a single `main.svelte` file unless you are specifically testing cross-module or child component behaviour, so the test is more portable.
- Avoid using `props` unless necessary, and use buttons and inputs to change state rather than component exports
- put the expected contents in an `<output>` element, get a reference to it with `const [output] = target.querySelectorAll('output')` (unlike `querySelector`, this tricks TypeScript into believing it exists, without non-null assertions). You can then `assert.htmlEqual(output.innerHTML, ...)` without having to include all the buttons etc

## Pull requests

When authoring pull request comments, don't include things like a 'Test plan' section or a list of completed checks such as `pnpm lint`. That's what CI is for. Repeating it is noisy and unnecessary.

## Brevity

Similarly, don't litter chats with 'Verified:' checklists of which tests and checks you ran. You are trusted to complete the appropriate verification steps without reporting them.
