---
title: Lifecycle hooks
---

<!-- - onMount/onDestroy
- mention that `$effect` might be better for your use case
- beforeUpdate/afterUpdate with deprecation notice?
- or skip this entirely and only have it in the reference docs? -->

In Svelte 5, the component lifecycle consists of only two parts: Its creation and its destruction. Everything in-between — when certain state is updated — is not related to the component as a whole; only the parts that need to react to the state change are notified. This is because under the hood the smallest unit of change is actually not a component, it's the (render) effects that the component sets up upon component initialization. Consequently, there's no such thing as a "before update"/"after update" hook.

## `onMount`

The `onMount` function schedules a callback to run as soon as the component has been mounted to the DOM. It must be called during the component's initialisation (but doesn't need to live _inside_ the component; it can be called from an external module).

`onMount` does not run inside a component that is rendered on the server.

```svelte
<script>
	import { onMount } from 'svelte';

	onMount(() => {
		console.log('the component has mounted');
	});
</script>
```

If a function is returned from `onMount`, it will be called when the component is unmounted.

```svelte
<script>
	import { onMount } from 'svelte';

	onMount(() => {
		const interval = setInterval(() => {
			console.log('beep');
		}, 1000);

		return () => clearInterval(interval);
	});
</script>
```

> [!NOTE] This behaviour will only work when the function passed to `onMount` is _synchronous_. `async` functions always return a `Promise`.

## `onDestroy`

Schedules a callback to run immediately before the component is unmounted.

Out of `onMount`, `beforeUpdate`, `afterUpdate` and `onDestroy`, this is the only one that runs inside a server-side component.

```svelte
<script>
	import { onDestroy } from 'svelte';

	onDestroy(() => {
		console.log('the component is being destroyed');
	});
</script>
```

When one component replaces another, for example inside a [`{#key}`](key) block or when the value of `Thing` in `<Thing />` changes, the new component is created before the old one is destroyed. The new component's `<script>` therefore runs before the old component's `onDestroy` callbacks. Those callbacks run before the new component's `onMount` callbacks, unless the old component plays an outro [transition](transition), in which case they run when the transition ends.

## `tick`

While there's no "after update" hook, you can use `tick` to ensure that the UI is updated before continuing. `tick` returns a promise that resolves once any pending state changes have been applied, or in the next microtask if there are none.

```svelte
<script>
	import { tick } from 'svelte';

	$effect.pre(() => {
		console.log('the component is about to update');
		tick().then(() => {
				console.log('the component just updated');
		});
	});
</script>
```

## Deprecated: `beforeUpdate` / `afterUpdate`

Svelte 4 contained hooks that ran before and after the component as a whole was updated. For backwards compatibility, these hooks were shimmed in Svelte 5 but not available inside components that use runes.

```svelte
<script>
	import { beforeUpdate, afterUpdate } from 'svelte';

	beforeUpdate(() => {
		console.log('the component is about to update');
	});

	afterUpdate(() => {
		console.log('the component just updated');
	});
</script>
```

Instead of `beforeUpdate` use `$effect.pre` and instead of `afterUpdate` use `$effect` instead — these runes offer more granular control and only react to the changes you're actually interested in.

### Chat window example

A chat window can follow new messages while the reader is near the bottom and keep their scroll position while they read older messages. Measure the viewport before adding a message, then wait for [`settled()`](svelte#settled) before scrolling. This works with both synchronous rendering and [await expressions](await-expressions), where a block update can run before [`$effect.pre`]($effect#$effect.pre).

```svelte
<script lang="ts">
	import { settled } from 'svelte';

	let viewport: HTMLDivElement;
	let messages = $state<string[]>([]);
	let text = $state('');

	async function addMessage(event: SubmitEvent) {
		event.preventDefault();
		if (!text.trim()) return;

		const shouldScroll = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= 20;

		messages.push(text);
		text = '';

		if (shouldScroll) {
			await settled();
			viewport.scrollTop = viewport.scrollHeight;
		}
	}
</script>

<div class="messages" bind:this={viewport}>
	{#each messages as message}
		<p>{message}</p>
	{/each}
</div>

<form onsubmit={addMessage}>
	<label>New message <input bind:value={text} /></label>
	<button>Send</button>
</form>

<style>
	.messages {
		max-height: 12rem;
		overflow-y: auto;
	}
</style>
```
