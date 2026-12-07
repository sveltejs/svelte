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

## :local(...)

To explicitly scope a rule as a descendant of this component, use the `:local(...)` modifier. The selector is kept as written and scoped to this component, so it applies whether or not it appears in this file's markup, and it is never reported as unused:

```svelte
<div>
	<Widget />
</div>

<style>
	:local(.title) {
		font-size: 1.25rem;
	}
</style>
```

## :local {...}

To scope a group of rules the same way, use a `:local` block:

```svelte
<style>
	:local {
		.title {
			font-size: 1.25rem;
		}

		.body {
			color: gray;
		}
	}
</style>
```
