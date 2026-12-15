---
title: Scoped styles
tags: styles-scoped
---

Svelte components can include a `<style>` element containing CSS that belongs to the component. This CSS is _scoped_ by default, meaning that styles will not apply to any elements on the page outside the component in question.

This works by adding a class to affected elements, which is based on a hash of the component styles (e.g. `svelte-123xyz`).

```svelte
<style>
	p {
		/* this will only affect <p> elements in this component */
		color: burlywood;
	}
</style>
```

## Styling child components

This feature is experimental and disabled by default. To opt in, set `experimental.scopedComponentStyles` in your compiler options, usually in `svelte.config.js`:

```js
/// file: svelte.config.js
export default {
	compilerOptions: {
		experimental: {
			scopedComponentStyles: true
		}
	}
};
```

With this option enabled, a selector that matches a component name in your template refers to that component. For example, if you use `<Button />`, `Button` targets the component and `button` targets native `<button>` elements. Without the option, both selectors target native buttons.

You can use the name of a child component in a selector. For example, if `Button` renders a `<button>`, you can style that element without `:global` and without `Button` having to forward a `class` prop:

```svelte
<script>
	import Button from './Button.svelte';
</script>

<Button class="large" />
<Button disabled />

<style>
	Button {
		border-radius: 0.5rem;

		&.large {
			font-size: 1.5rem;
		}

		> :disabled {
			opacity: 0.5;
		}
	}
</style>
```

> [!NOTE] Component styles use the CSS [`@scope`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@scope) at-rule. Browsers that don't support `@scope` ignore rules generated with it. Svelte doesn't generate a fallback.

### Which elements are styled?

`Button` selects **all the top-level elements** rendered by each `<Button>` in this component. If `Button` renders two buttons, both are styled. If it renders only text, there's no element to style.

If `Button` renders another component, Svelte looks through any wrappers it generated for component styles or [custom properties](custom-properties). It stops at the first real element on each branch. For example, if `Button` renders `<BaseButton />` and `BaseButton` renders `<button><strong>Save</strong></button>`, `Button` styles the `<button>`, not the `<strong>`. If `BaseButton` adds a `<div>` around the button, the `<div>` becomes the top-level element instead.

Use a child combinator (`>`) to filter the top-level elements. For example, if `Button` renders `<button><strong>Save</strong></button>`:

```css
Button { /* the <button> */ }
Button > * { /* also the <button> */ }
Button > button { /* the <button>, but not any other top-level elements */ }
Button > strong { /* no match — the <strong> isn't a top-level element */ }
Button > * > strong { /* the <strong> directly inside the <button> */ }
Button strong { /* any <strong> inside the component, at any depth */ }
```

The same applies to nested rules: `Button { & > button { ... } }` and `Button { > button { ... } }` both select top-level buttons.

### Combining component selectors

Component names are local to the template. You can combine them when you pass one component to another:

```svelte
<script>
	import SortableList from './SortableList.svelte';
	import SortableItem from './SortableItem.svelte';
</script>

<SortableList>
	<SortableItem />
</SortableList>

<style>
	SortableList SortableItem {
		color: red;
	}
</style>
```

This selects the roots of the `SortableItem` you passed in, provided they're rendered inside `SortableList`. It also works with snippets and with nested CSS (`SortableList { SortableItem { ... } }`). It doesn't select a `SortableItem` that `SortableList.svelte` creates internally, even if both files import the same component. In contrast, `SortableList strong` matches rendered `<strong>` elements regardless of which file created them.

`SortableList > SortableItem` only matches if the item is rendered at the top level of the list. If the list wraps its contents in a `<section>`, use `SortableList SortableItem` instead.

Component names are case-sensitive. If you import `Button` as `SaveButton`, use `SaveButton` in your CSS. For a component like `<Dialog.Trigger>`, escape the dot (`Dialog\.Trigger`). Without the escape, `Dialog.Trigger` matches a `<Dialog>` with a `Trigger` class.

### Matching props and element state

Class, ID and attribute selectors on a component match **props passed to it**, not attributes on the elements it renders. The prop doesn't have to be forwarded to an element. Svelte records whether each selector matches using empty `data-*` attributes on the wrapper. The markers reveal the result of the test, not the raw prop value.

| Selector | Matches |
| --- | --- |
| `Button.large` | A `class` prop containing `large` |
| `Button#save` | An `id` prop equal to `save` |
| `Button[variant="primary"]` | A `variant` prop equal to `primary` |
| `Button[disabled]` | A non-nullish `disabled` prop, including `false` |
| `Button[disabled="true"]` | A `disabled` prop whose string value is `true` |
| `Button > [disabled]` | Top-level elements with a `disabled` attribute |
| `Button > :disabled` | Disabled top-level elements, regardless of the props passed to `Button` |
| `Button > ::before` | The `::before` pseudo-element of each top-level element |

For example, if a library adds a `data-dragging` attribute to its rendered element, use `SortableItem > [data-dragging]`. Without the `>`, `SortableItem[data-dragging]` checks the prop instead. With just a space, `SortableItem [data-dragging]` also matches deeper descendants.

State pseudo-classes and pseudo-elements belong to rendered elements. Use `Button > :hover` and `Button > ::before`, not `Button:hover` or `Button::before`. In a nested rule, write `> :hover` or `& > :hover`.

You can use `:is(...)`, `:where(...)` and `:not(...)` on either side of `>`. For example, `Button:not(.large)` checks the `class` prop, while `Button > :not(.large)` checks the classes of each rendered root.

- To require **both** a `large` class prop and a disabled root, use `Button.large > :disabled`.
- To match **either** condition, use `Button.large, Button > :disabled`. Writing `Button:is(.large, :disabled)` is a compile error.

### Testing what a component contains

Use `:has(...)` on the component to style **all** its roots when any of its contents match. Use `> :has(...)` to style only the individual roots that contain a match:

```css
SortableList:has(SortableItem) { /* the list contains a locally declared item */ }
SortableList:has(> SortableItem) { /* the item is at the top level */ }
SortableList:has([data-dragging]) { /* any element in the list is being dragged */ }
SortableList > :has([data-dragging]) { /* only roots with a dragged descendant */ }
```

You can also test one component to style a sibling. For example, `Button:has(> :enabled) + Link` styles an adjacent `Link` if at least one of the `Button` roots is enabled. An enabled control nested inside a real element doesn't count.

### Wrappers and the cascade

Svelte wraps matching component instances in a `<svelte-css-wrapper style="display: contents">` element, or a `<g>` in SVG. If you also pass custom properties, the two features share a single wrapper. An ordinary `<g>` in your markup is still a real element.

The wrapper is part of the DOM even though it doesn't create a layout box. Adding a component selector can therefore change what JavaScript sees: for example, `parent.firstElementChild` may now be the wrapper rather than the element rendered by the child. You can use `Button + Button` to select adjacent component instances, but selectors like `.toolbar > button` won't match a button behind a wrapper. Avoid introducing wrappers where HTML requires specific children, such as directly inside a `<table>`, since browsers may move them and break hydration.

`:first-child`, `:last-child`, `:only-child`, `:nth-child(...)` and `:nth-last-child(...)` test the **wrapper's position among its element siblings**. For example, if you render three `<Button>` instances in an otherwise empty container, `Button:nth-child(2)` styles all the roots of the second instance. Other elements in the container count too.

Since different components share the same wrapper tag, `:first-of-type`, `:last-of-type`, `:only-of-type`, `:nth-of-type(...)` and `:nth-last-of-type(...)` are not supported on component selectors. Neither is the `of <selector>` form of `:nth-child(...)` or `:nth-last-child(...)`. These restrictions don't apply to ordinary element selectors such as `Button > strong:first-of-type`.

Component styles participate in the normal CSS cascade. A component's own styles can win if they have higher specificity. When specificity is tied, CSS [scoping proximity](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@scope#how_scope_conflicts_are_resolved) can affect which rule wins.

## Specificity

Each scoped selector receives a [specificity](https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity) increase of 0-1-0, as a result of the scoping class (e.g. `.svelte-123xyz`) being added to the selector. This means that (for example) a `p` selector defined in a component will take precedence over a `p` selector defined in a global stylesheet, even if the global stylesheet is loaded later.

In some cases, the scoping class must be added to a selector multiple times, but after the first occurrence it is added with `:where(.svelte-xyz123)` in order to not increase specificity further.

## Scoped keyframes

If a component defines `@keyframes`, the name is scoped to the component using the same hashing approach. Any `animation` rules in the component will be similarly adjusted:

```svelte
<style>
	.bouncy {
		animation: bounce 10s;
	}

	/* these keyframes are only accessible inside this component */
	@keyframes bounce {
		/* ... */
	}
</style>
```
