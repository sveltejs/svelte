## custom_renderer_unavailable_on_server

> You need to specify a custom condition to use a custom renderer in a non-browser environment such as Node. Add the `svelte-custom-renderer` resolve condition (eg. run Node with `--conditions=svelte-custom-renderer`).
>
> If you're using a bundler, add `svelte-custom-renderer` to its list of resolve conditions instead.

## each_block_not_iterable

> {#each} only works with iterable values.

An `{#each}` block can only iterate over arrays, array-like objects and iterables. In development mode, passing a truthy value that is none of those (for example a plain object) throws this error instead of silently rendering nothing. Falsy values (for example the `false` in `{#each cond && [item]}` while the condition is false) still render nothing.

## experimental_async_required

> Cannot use `%name%(...)` unless the `experimental.async` compiler option is `true`

## invalid_default_snippet

> Cannot use `{@render children(...)}` if the parent component uses `let:` directives. Consider using a named snippet instead

This error would be thrown in a setup like this:

```svelte
<!--- file: Parent.svelte --->
<List {items} let:entry>
    <span>{entry}</span>
</List>
```

```svelte
<!--- file: List.svelte --->
<script>
    let { items, children } = $props();
</script>

<ul>
    {#each items as item}
        <li>{@render children(item)}</li>
    {/each}
</ul>
```

Here, `List.svelte` is using `{@render children(item)` which means it expects `Parent.svelte` to use snippets. Instead, `Parent.svelte` uses the deprecated `let:` directive. This combination of APIs is incompatible, hence the error.

## invalid_snippet

> Could not `{@render}` a non-snippet value

## invalid_snippet_arguments

> A snippet function was passed invalid arguments. Snippets should only be instantiated via `{@render ...}`

## invalid_snippet_nullish

> Could not `{@render}` snippet due to the expression being `null` or `undefined`. Consider using optional chaining `{@render snippet?.()}`

## invariant_violation

> An invariant violation occurred, meaning Svelte's internal assumptions were flawed. This is a bug in Svelte, not your app — please open an issue at https://github.com/sveltejs/svelte, citing the following message: "%message%"

## lifecycle_outside_component

> `%name%(...)` can only be used during component initialisation

Certain lifecycle methods can only be used during component initialisation. To fix this, make sure you're invoking the method inside the _top level of the instance script_ of your component.

```svelte
<script>
    import { onMount } from 'svelte';

    function handleClick() {
        // This is wrong
        onMount(() => {})
    }

    // This is correct
    onMount(() => {})
</script>

<button onclick={handleClick}>click me</button>
```

## missing_context

> Context was not set in the current component or any of its ancestors

The [`createContext()`](svelte#createContext) utility returns a `[get, set, has]` triplet of functions. `get` will throw an error if `set` was not used to set the context in the current component or any of its ancestors.

## set_context_after_init

> `setContext` must be called when a component first initializes, not in a subsequent effect or after an `await` expression

This restriction only applies when using the `experimental.async` option, which will be active by default in Svelte 6.

## snippet_without_render_tag

> Attempted to render a snippet without a `{@render}` block. This would cause the snippet code to be stringified instead of its content being rendered to the DOM. To fix this, change `{snippet}` to `{@render snippet()}`.

A component throwing this error will look something like this (`children` is not being rendered):

```svelte
<script>
    let { children } = $props();
</script>

{children}
```

...or like this (a parent component is passing a snippet where a non-snippet value is expected):

```svelte
<!--- file: Parent.svelte --->
<ChildComponent>
  {#snippet label()}
    <span>Hi!</span>
  {/snippet}
</ChildComponent>
```

```svelte
<!--- file: Child.svelte --->
<script>
  let { label } = $props();
</script>

<!-- This component doesn't expect a snippet, but the parent provided one -->
<p>{label}</p>
```

## store_invalid_shape

> `%name%` is not a store with a `subscribe` method

## svelte_element_invalid_this_value

> The `this` prop on `<svelte:element>` must be a string, if defined
