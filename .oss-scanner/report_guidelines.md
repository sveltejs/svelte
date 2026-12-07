# How we would like reports written

## Layout and length

- Follow the https://github.com/sveltejs/svelte/security/advisories/new template.
- The 'Summary' section should describe the issue in concise, broad, straightforward terms. This is what will eventually be published, and should not include details that make it trivial for an attacker to exploit the vulnerability. It should consist of two or three sentences stating what an attacker can achieve, through which Svelte feature or API, and under what conditions. 
- The 'Details' section is aimed at maintainers, and may or may not be redacted before publication.
- Keep each report concise and readable in a few minutes.

## What every report should state

- The exact commit SHA on `main` (and the version in `packages/svelte/package.json`) that was tested.
- The affected file path(s) and function(s) under `packages/svelte/src/`, and the public entry point that reaches them (`svelte`, `svelte/server`, `svelte/compiler`, etc.).
- Whether any non-default compile or render options are required, especially `experimental.*` flags, runes vs legacy mode, `csp`, `hydratable`, or SSR vs client/hydration mode.
- The attacker's starting position (for example, an untrusted string or object prop rendered by a component, untrusted data serialized via `hydratable()`, a concurrent SSR request, or untrusted component source).
- Expected vs actual behavior.
- A minimal, self-contained reproduction that a maintainer can run directly (ideally a small `.svelte` component paired with a `render()`, `mount()`, or `hydrate()` snippet, or a Vitest test under `packages/svelte/tests/`).
- Whether the reproduction was executed in the scanner environment (Node, jsdom, or Playwright Chromium), along with the exact command run and observed output.

## Style

- One root cause per report. If the same root cause affects both SSR and client paths or multiple entry points, describe all affected paths in a single report.
- Start the title with the affected subsystem in brackets, for example `[server]`, `[client]`, `[hydration]`, or `[compiler]`.
- Use plain, factual language. Distinguish demonstrated impact from inferred impact, and avoid speculation beyond what the reproduction shows.
- Use fenced code blocks for Svelte components, JavaScript snippets, generated output, and HTML/DOM output.
