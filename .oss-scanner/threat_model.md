# Threat model

This threat model aligns with Svelte's Security Policy (`https://github.com/sveltejs/svelte/security/policy`).

## What this project does and where untrusted input enters

Svelte (`packages/svelte`) is a compiler and client/server UI framework. At build time, `svelte/compiler` compiles `.svelte` components and `.svelte.js`/`.svelte.ts` modules into JavaScript for client (DOM and hydration) and server (SSR) targets. At runtime, applications render components on the server with `render()` from `svelte/server` and mount or hydrate them in the browser with `mount()` and `hydrate()` from `svelte`.

Untrusted input enters primarily through application data rendered by Svelte components:

- Dynamic text interpolations (`{expr}`), attributes, spread attributes (`{...props}`), `class` and `style` directives, and dynamic `<svelte:element this={tag}>` tags during both SSR (`packages/svelte/src/escaping.js`, `packages/svelte/src/internal/server/`) and client DOM rendering/hydration (`packages/svelte/src/internal/client/dom/`).
- Serialization and deserialization of hydration data and SSR metadata (`hydratable()` in `packages/svelte/src/internal/server/hydratable.js` and `packages/svelte/src/internal/client/hydratable.js`, plus `render()` options such as CSP nonces and head/body rendering).
- Concurrent server-side rendering context isolation (`packages/svelte/src/internal/server/context.js`, `render-context.js`, `renderer.js`), where state leaking across concurrent requests can expose one user's data to another.
- Untrusted application data passed into reactive proxies, stores, bindings, and shared attribute or cloning helpers (`packages/svelte/src/internal/client/proxy.js`, `packages/svelte/src/internal/shared/`).
- Supply-chain and CI risks in how this repository builds, tests, or publishes itself (for example `.github/workflows/`).

Primary vulnerability classes of interest:

- Cross-site scripting (XSS) via escaping bypasses, raw-text or special element handling (`script`, `style`, `title`, `textarea`, etc.), attribute or spread-attribute sanitization bypasses (such as inline event handlers or attribute breakout), hydration script/payload injection, or SSR/client mismatches when an application passes untrusted data to constructs Svelte is expected to escape safely.
- Cross-request data or context leakage during SSR (including async SSR).
- Prototype pollution reachable from untrusted application data through public runtime APIs.
- Content Security Policy (CSP) or Trusted Types bypasses introduced by Svelte's runtime or SSR output.

## Components that matter most / least

- **Most important**:
  - `packages/svelte/src/escaping.js`
  - `packages/svelte/src/internal/server/` (SSR renderer, `renderer.js`, `hydratable.js`, `hydration.js`, `context.js`, `render-context.js`, `blocks/`)
  - `packages/svelte/src/internal/client/dom/` (DOM rendering, hydration, `elements/attributes.js`, `elements/style.js`, `elements/class.js`, `elements/events.js`, `blocks/svelte-element.js`, `blocks/svelte-head.js`, `blocks/html.js`, `reconciler.js`, `template.js`)
  - `packages/svelte/src/internal/client/hydratable.js`, `proxy.js`, `context.js`, `runtime.js`
  - `packages/svelte/src/internal/shared/` (`attributes.js`, `clone.js`, `validate.js`, `utils.js`)
  - `packages/svelte/src/compiler/phases/3-transform/` where generated client or server code affects escaping, attribute/event handling, hydration, or SSR/client parity.
- **Less important**:
  - `packages/svelte/src/compiler/phases/1-parse/`, `2-analyze/`, `preprocess/`, `migrate/`, and `print/` are build-time tools that normally operate on developer-authored source. Report issues here only if they cause unsafe generated output for safe-looking components (for example, broken escaping or code/XSS injection from runtime data or standard template constructs), or severe code execution when compiling untrusted templates (with the trust boundary stated clearly).
- **Out of scope**:
  - `documentation/`, `playgrounds/`, `benchmarking/`, `assets/`, and test fixtures under `packages/svelte/tests/`.
  - Issues only present in third-party dependencies (report those upstream).
  - Issues that can only be exploited when the underlying platform (browser or server runtime) is already compromised.
  - Denial of service via excessive legitimate use.
  - Dev-time-only denial of service (for example, crafted `.svelte` source strings that cause slow compilation or ReDoS in `parse`, `compile`, or `preprocess`); per Svelte's Security Policy, these are regular bugs rather than security vulnerabilities.
  - Issues only present in experimental features explicitly gated behind an `experimental.<name>` compiler flag (per Svelte's Security Policy, these are out of scope by default unless unusually severe or trivial to exploit).

## How to exercise it

- Build: `pnpm build`
- Full test suite: `pnpm test`
- Single test suite: `pnpm test <suite>` (for example `pnpm test server-side-rendering`, `pnpm test hydration`, `pnpm test runtime-runes`, `pnpm test runtime-browser`)
- Filtered test within a suite: `pnpm test <suite> -t <name>`
- Bypass cached compiled test fixtures: `NO_COMPILE_CACHE=true pnpm test <suite>`
- Real browser execution: Chromium is installed via Playwright (`PLAYWRIGHT_BROWSERS_PATH=/opt/playwright`) and used by `packages/svelte/tests/runtime-browser/test.ts`, enabling browser-level verification of DOM XSS and hydration behavior in addition to jsdom (`runtime-runes`, `hydration`) and Node SSR (`server-side-rendering`).
- Type checking and linting: `pnpm -r check` and `pnpm lint`.

## How you rate severity

- **Critical**: Server-side arbitrary code execution, cross-request data leakage exposing sensitive data across concurrent SSR requests under default configuration, or trivial XSS in common default usage patterns requiring no unusual component setup.
- **High**: XSS (SSR, hydration, or client DOM) when an application passes untrusted data to a Svelte construct expected to escape or neutralize it (such as `{expr}` text interpolation, standard attributes, `{...props}` attribute spreads, `hydratable()`, or dynamic `<svelte:element>` without opting into raw HTML); CSP or Trusted Types bypasses leading to script execution; prototype pollution reachable from untrusted input through public APIs.
- **Medium**: XSS or HTML/attribute injection requiring specific non-default options or uncommon component patterns; server-side runtime crashes or unbounded memory allocation triggered by untrusted runtime data during SSR; severe issues restricted to `experimental.*` features that would otherwise be high or critical.
- **Low**: Minor information disclosure, defense-in-depth hardening issues without a demonstrated exploit, or edge cases requiring contrived application code.

## Anything to leave alone

- `{@html ...}` is explicitly unsanitized raw HTML injection; passing untrusted user content to `{@html ...}` is an application bug, not a Svelte vulnerability.
- Passing untrusted URLs directly to URL attributes such as `href`, `src`, `action`, `formaction`, or `xlink:href` (for example `javascript:` URLs) is the application's responsibility to validate; do not report this unless Svelte transforms a safe value into an executable one.
- Dev-time-only compiler DoS or parser/preprocessor ReDoS on malicious `.svelte` source files.
- Issues solely affecting `experimental.*` features unless unusually severe (and always note the experimental flag clearly).
- Vulnerabilities in third-party dependencies (`acorn`, `esrap`, `devalue`, `clsx`, `jsdom`, `vitest`, etc.) unless caused by how Svelte invokes or wraps them.
