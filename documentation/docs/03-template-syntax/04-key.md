---
title: {#key ...}
tags: template-key
---

```svelte
<!--- copy: false  --->
{#key expression}...{/key}
```

Key blocks destroy and recreate their contents when the value of an expression changes. When used around components, this will cause them to be reinstantiated and reinitialised:

```svelte
{#key value}
	<Component />
{/key}
```

It's also useful if you want a transition to play whenever a value changes:

```svelte
{#key value}
	<div transition:fade>{value}</div>
{/key}
```

You can track multiple values via an array — this component will be recreated when any of `a`, `b` or `c` change, because they will cause the array itself to be recomputed:

```svelte
{#key [a, b, c]}
	<Component />
{/key}
```

If the expression is a function reference, Svelte uses the function itself as the key. It does not call the function. Use a function call if you want its return value to be the key.

In this example, changing pages recreates the input and clears its text. Using `{#key getPage}` instead would leave the input in place because the function reference doesn't change.

```svelte
<script>
	let page = $state(1);

	function getPage() {
		return page;
	}
</script>

<button onclick={() => (page += 1)}>Next page</button>

{#key getPage()}
	<label>
		Notes for page {page}
		<input />
	</label>
{/key}
```
