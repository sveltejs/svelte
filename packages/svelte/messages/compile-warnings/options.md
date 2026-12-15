## options_deprecated_accessors

> The `accessors` option has been deprecated. It will have no effect in runes mode

## options_deprecated_component_api

> `compatibility.componentApi: 4` is deprecated. Use `mount` or `hydrate` on the client and `render` on the server instead

The `compatibility.componentApi` option lets Svelte 5 components emulate the Svelte 4 component API. Before removing it, [migrate code that instantiates components](v5-migration-guide#Components-are-no-longer-classes) or update any dependencies that still use the class-based API.

## options_deprecated_immutable

> The `immutable` option has been deprecated. It will have no effect in runes mode

## options_missing_custom_element

> The `customElement` option is used when generating a custom element. Did you forget the `customElement: true` compile option?

## options_removed_enable_sourcemap

> The `enableSourcemap` option has been removed. Source maps are always generated now, and tooling can choose to ignore them

## options_removed_hydratable

> The `hydratable` option has been removed. Svelte components are always hydratable now

## options_removed_loop_guard_timeout

> The `loopGuardTimeout` option has been removed

## options_renamed_ssr_dom

> `generate: "dom"` and `generate: "ssr"` options have been renamed to "client" and "server" respectively
