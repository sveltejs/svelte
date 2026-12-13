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

Use a component's name to style its top-level elements. You can match props with class, ID and attribute selectors, or use a descendant selector to style elements inside the component:

```svelte
<script>
	import Button from './Button.svelte';
</script>

<Button class="large" />

<style>
	Button.large {
		font-size: 2em;
	}

	Button strong {
		color: red;
	}
</style>
```

`Button.large` matches the `class` prop passed to `Button`, even if `Button` doesn't forward it to an element. `Button strong` matches any `<strong>` inside that instance of `Button`.

Pseudo-classes and pseudo-elements apply to the component's top-level elements. For example, `Button:disabled` matches disabled elements rendered at the top level, whereas `Button[disabled="true"]` matches the prop passed to `Button`. `Button::before` targets the `::before` pseudo-element of each top-level element.

Like passing [custom properties](custom-properties) to a component, this adds a `<svelte-css-wrapper style="display: contents">` element (or a `<g>` in SVG). If you do both, they share a wrapper. Keep this in mind when using child combinators (`>`) or placing components inside elements like `<table>` that only allow certain children.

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
