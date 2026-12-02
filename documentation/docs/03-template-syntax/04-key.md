---
title: {#key ...}
tags: template-key
---

```svelte
<!--- copy: false  --->
{#key expression}...{/key}
{#key expression1, expression2, ...}...{/key}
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


To recreate the contents when any of several values changes, separate the expressions with commas:

```svelte
{#key a, b.c}
	<Component />
{/key}
```

Each value is compared separately, using the same comparison as a single key. Replacing `b` with a new object whose `c` property has the same value will not recreate this block. In runes mode, object and array values are compared by reference — `{#key [a, b.c]}` still uses the array itself as a single key, rather than its elements.

> [!NOTE] This is a breaking change for Svelte 6. Previously, `{#key a, b}` was a JavaScript comma expression, whose value is `b`. To keep that behavior, parenthesize it: `{#key (a, b)}`.
