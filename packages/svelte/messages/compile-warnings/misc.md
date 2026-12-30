## bidirectional_control_characters

> A bidirectional control character was detected in your code. These characters can be used to alter the visual direction of your code and could have unintended consequences

Bidirectional control characters can alter the direction in which text appears to be in. For example, via control characters, you can make `defabc` look like `abcdef`. As a result, if you were to unknowingly copy and paste some code that has these control characters, they may alter the behavior of your code in ways you did not intend. See [trojansource.codes](https://trojansource.codes/) for more information.

## legacy_code

> `%code%` is no longer valid — please use `%suggestion%` instead

## legacy_mode_deprecated

> Legacy mode is deprecated. %suggestion%

Migrate this component to [runes mode](what-are-runes). The compiler reports only one instance of legacy syntax per component, so you may need to make several changes together:

- Replace `export let`, `$$props` and `$$restProps` with [`$props()`]($props)
- Replace reactive `$:` statements with [`$derived(...)`]($derived) for computed values or [`$effect(...)`]($effect) for side effects
- Declare reactive state with [`$state(...)`]($state) rather than relying on assignments to ordinary variables
- Remove any explicit `runes={false}` setting from `<svelte:options>` or `runes: false` from your compiler options

See the [migration guide](v5-migration-guide) for details, including how to automate most of these changes with the [migration script](v5-migration-guide#Migration-script):

```bash
npx sv migrate svelte-5
```

## unknown_code

> `%code%` is not a recognised code

> `%code%` is not a recognised code (did you mean `%suggestion%`?)
