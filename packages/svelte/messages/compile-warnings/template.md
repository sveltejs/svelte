## action_deprecated

> Actions (`use:`) are deprecated. Use attachments (`{@attach ...}`) instead

[Attachments](@attach) are more flexible and composable than actions. If you're using an existing action, you can convert it to an attachment with [`fromAction`](svelte-attachments#fromAction) from `svelte/attachments`:

```svelte
<script>
	+++import { fromAction } from 'svelte/attachments';+++
</script>

<div ---use:foo--- +++{@attach fromAction(foo)}+++></div>
<div ---use:bar={value}--- +++{@attach fromAction(bar, () => value)}+++></div>
```

## attribute_avoid_is

> The "is" attribute is not supported cross-browser and should be avoided

## attribute_global_event_reference

> You are referencing `globalThis.%name%`. Did you forget to declare a variable with that name?

## attribute_illegal_colon

> Attributes should not contain ':' characters to prevent ambiguity with Svelte directives

## attribute_invalid_property_name

> '%wrong%' is not a valid HTML attribute. Did you mean '%right%'?

## attribute_quoted

> Quoted attributes on components and custom elements will be stringified in a future version of Svelte. If this isn't what you want, remove the quotes

## await_block_deprecated

> `{#await ...}` blocks are deprecated when `experimental.async` is enabled. Use `await` expressions instead

With `experimental.async` enabled, you can use [`await` expressions](await-expressions) directly in your markup. To show a loading state or handle errors, wrap the content in a [`<svelte:boundary>`](svelte-boundary) with `pending` or `failed` snippets.

Unlike the pending branch of an `{#await ...}` block, a `pending` snippet is only shown when the boundary is first created. For subsequent updates, use [`$effect.pending()`]($effect#$effect.pending).

## bind_invalid_each_rest

> The rest operator (...) will create a new object and binding '%name%' with the original object will not work

## block_empty

> Empty block

## class_directive_deprecated

> `class:` directives are deprecated. Use a `class` attribute with an object or array instead

Since Svelte 5.16, the [`class` attribute](class#Attributes-Objects-and-arrays) accepts objects and arrays. Use an object to toggle one or more classes:

```svelte
<div ---class:active class:disabled={!enabled}--- +++class={{ active, disabled: !enabled }}+++>...</div>
```

If the element already has a `class` attribute, use an array to combine it with the conditional classes:

```svelte
<div ---class="card" class:selected--- +++class={['card', { selected }]}+++>...</div>
```

To migrate `class:` directives automatically, run:

```sh
npx sv migrate class
```

## component_name_lowercase

> `<%name%>` will be treated as an HTML element unless it begins with a capital letter

## const_tag_deprecated

> `{@const ...}` is deprecated in runes mode. Use declaration tags with `$derived` instead. You can auto-migrate with `npx sv migrate const`

See [declaration tags](basic-markup#Declaration-tags) for more info.

## debug_tag_deprecated

> `{@debug ...}` is deprecated. Use `{$inspect(...)}` in runes mode instead

See [inspecting values in templates]($inspect#In-templates).

## element_implicitly_closed

> This element is implicitly closed by the following `%tag%`, which can cause an unexpected DOM structure. Add an explicit `%closing%` to avoid surprises.

In HTML, some elements are implicitly closed by another element. For example, you cannot nest a `<p>` inside another `<p>`:

```html
<!-- this HTML... -->
<p><p>hello</p>

<!-- results in this DOM structure -->
<p></p>
<p>hello</p>
```

Similarly, a parent element's closing tag will implicitly close all child elements, even if the `</` was a typo and you meant to create a _new_ element. To avoid ambiguity, it's always a good idea to have an explicit closing tag.

## element_invalid_self_closing_tag

> Self-closing HTML tags for non-void elements are ambiguous — use `<%name% ...></%name%>` rather than `<%name% ... />`

In HTML, there's [no such thing as a self-closing tag](https://jakearchibald.com/2023/against-self-closing-tags-in-html/). While this _looks_ like a self-contained element with some text next to it...

```html
<div>
	<span class="icon" /> some text!
</div>
```

...a spec-compliant HTML parser (such as a browser) will in fact parse it like this, with the text _inside_ the icon:

```html
<div>
	<span class="icon"> some text! </span>
</div>
```

Some templating languages (including Svelte) will 'fix' HTML by turning `<span />` into `<span></span>`. Others adhere to the spec. Both result in ambiguity and confusion when copy-pasting code between different contexts, so Svelte prompts you to resolve the ambiguity directly by having an explicit closing tag.

To automate this, run the dedicated migration:

```sh
npx sv migrate self-closing-tags
```

In a future version of Svelte, self-closing tags may be upgraded from a warning to an error.

## event_directive_deprecated

> Using `on:%name%` to listen to component events is deprecated. Use a callback prop instead

> Using `on:%name%` to listen to the %name% event is deprecated. Use the event attribute `%attribute%` instead

> Using `on:%name%` to listen to the %name% event is deprecated. Use `on` from `svelte/events` with `%options%` instead

> Using `on:%name%` to forward events is deprecated. Accept and forward a callback prop such as `%callback%` instead

> Using `on:%name%` to forward events is deprecated. Pass a callback prop to `on` from `svelte/events` with `%forward_options%` instead

To [forward an event](v5-migration-guide#Event-changes-Bubbling-events), accept a callback prop and pass it on, for example `<button {onclick}>` rather than `<button on:click>`.

When replacing `|preventDefault`, call `event.preventDefault()` in the handler. The `ontouchstart` and `ontouchmove` attributes use passive listeners, so use `on` from `svelte/events` with `{ passive: false }` if you need to cancel those events.

For [component events](v5-migration-guide#Event-changes-Component-events), you may also need to update the child component to accept a callback prop instead of dispatching an event. If the component comes from a library, check whether a newer version provides a callback prop.

See [the migration guide](v5-migration-guide#Event-changes) for more info.

## let_directive_deprecated

> `let:` directives are deprecated. Use snippet parameters instead

See [the migration guide](v5-migration-guide#Snippets-instead-of-slots-Passing-data-back-up) for more info.

## node_invalid_placement_ssr

> %message%. When rendering this component on the server, the resulting HTML will be modified by the browser (by moving, removing, or inserting elements), likely resulting in a `hydration_mismatch` warning

HTML restricts where certain elements can appear. In case of a violation the browser will 'repair' the HTML in a way that breaks Svelte's assumptions about the structure of your components. Some examples:

- `<p>hello <div>world</div></p>` will result in `<p>hello </p><div>world</div><p></p>` (the `<div>` autoclosed the `<p>` because `<p>` cannot contain block-level elements)
- `<option><div>option a</div></option>` will result in `<option>option a</option>` (the `<div>` is removed)
- `<table><tr><td>cell</td></tr></table>` will result in `<table><tbody><tr><td>cell</td></tr></tbody></table>` (a `<tbody>` is auto-inserted)

This code will work when the component is rendered on the client (which is why this is a warning rather than an error), but if you use server rendering it will cause hydration to fail.

## script_context_deprecated

> `context="module"` is deprecated, use the `module` attribute instead

```svelte
<script ---context="module"--- +++module+++>
	let foo = 'bar';
</script>
```

## script_unknown_attribute

> Unrecognised attribute — should be one of `generics`, `lang` or `module`. If this exists for a preprocessor, ensure that the preprocessor removes it

## slot_attribute_deprecated

> Using the `slot` attribute to pass content to a component is deprecated. Use a `{#snippet ...}` block instead

See [the migration guide](v5-migration-guide#Snippets-instead-of-slots) for more info. This does not apply to native slots in custom elements.

## slot_element_deprecated

> Using `<slot>` to render parent content is deprecated. Use `{@render ...}` tags instead

See [the migration guide](v5-migration-guide#Snippets-instead-of-slots) for more info.

## slots_deprecated

> `$$slots` is deprecated. Check whether the corresponding snippet prop was provided instead

The default slot corresponds to the `children` prop. See [the migration guide](v5-migration-guide#Snippets-instead-of-slots) for more info.

## svelte_component_deprecated

> `<svelte:component>` is deprecated — components are dynamic by default in runes mode

In previous versions of Svelte, the component constructor was fixed when the component was rendered. In other words, if you wanted `<X>` to re-render when `X` changed, you would either have to use `<svelte:component this={X}>` or put the component inside a `{#key X}...{/key}` block.

In runes mode this is no longer true — if `X` changes, `<X>` re-renders. If you rely on this behaviour, migrate the component to runes mode before removing `<svelte:component>`.

In some cases `<object.property>` syntax can be used as a replacement; a lowercased variable with property access is recognized as a component in Svelte 5.

For more complex expressions, use a [declaration tag](basic-markup#Declaration-tags) to create a derived value:

<!-- prettier-ignore -->
```svelte
{#each items as item}
	---<svelte:component this={item.condition ? Y : Z} />---
	+++{const Component = $derived(item.condition ? Y : Z)}+++
	+++<Component />+++
{/each}
```

You can also declare the derived value in your `<script>`:

<!-- prettier-ignore -->
```svelte
<script>
	// ...
	let condition = $state(false);
	+++const Component = $derived(condition ? Y : Z);+++
</script>

---<svelte:component this={condition ? Y : Z} />---
+++<Component />+++
```

## svelte_element_invalid_this

> `this` should be an `{expression}`. Using a string attribute value will cause an error in future versions of Svelte

## svelte_fragment_deprecated

> `<svelte:fragment>` is deprecated. Use a `{#snippet ...}` block instead

See [the migration guide](v5-migration-guide#Snippets-instead-of-slots) for more info.

## svelte_self_deprecated

> `<svelte:self>` is deprecated — use self-imports (e.g. `import %name% from './%basename%'`) instead

See [the note in the docs](legacy-svelte-self) for more info.
