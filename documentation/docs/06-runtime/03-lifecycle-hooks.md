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

## Chat autoscroll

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

This migration example assumes synchronous rendering. For an approach that also works with [await expressions](await-expressions), see [Chat autoscroll](#Chat-autoscroll).

To implement a chat window that autoscrolls to the bottom when new messages appear (but only if you were _already_ scrolled to the bottom), we need to measure the DOM before we update it.

In Svelte 4, we do this with `beforeUpdate`, but this is a flawed approach — it fires before _every_ update, whether it's relevant or not. In the example below, we need to introduce checks like `updatingMessages` to make sure we don't mess with the scroll position when someone toggles dark mode.

With runes, we can use `$effect.pre`, which behaves the same as `$effect` but runs before DOM updates scheduled after it (see [$effect.pre]($effect#$effect.pre) for the exact ordering). As long as we explicitly reference `messages` inside the effect body, it will run whenever `messages` changes, but _not_ when `theme` changes.

`beforeUpdate`, and its equally troublesome counterpart `afterUpdate`, are therefore deprecated in Svelte 5.

- [Before](/playground/untitled#H4sIAAAAAAAAA31UXa_bNgz9K6yL1QkW52O3BXaVOMMeBgwY9tY93dwHxaZtLbJkSHQ-ZuS_D7Itx0nawkAiUTzi4SGpJsiERBuwtyZQvMSABb9XVTAL6FK5jT2iJAxmgdW1SZxlYxMjKtru1I5EWWlD0MAeM23wnyrlhDPgGaHxGxLJAa6QGV1C2F0XrnfKwSUS1M5NqPxvtJbnaCGGjEuLa-9ABZYIMYQpN4dwMJc3_7fwhDLRJQJpMLXCpOD0IZxBSIWwICxwqCRP2vOCqxx0TcBVCsTlAfjebR3Ohu8jZkeBJ5debxqnOJlMId5C4-w7EhlMPjzmMQWDVBu17nwSrSwBr0nbxGgpIR7uh0-fhvVcZ5lF-hNFXhD8fLN3qK-6gu2jsXeO4Muyp9pRugWbeqY7ctWYTOdUoLpPwn1P0SbL2bejTdcedfXLq4_9w4p27mpHWa0SElq5gqQS_8JLqk9qgkdUNB0r21rmB7xAHMcQ_qEITTjKqFOW8EwQQ-dM3ORI8yOXNQ5E2yo5t3Fl-rNvUCYzwo6bbT6f--2sDfs-uD1Hd30bjgTyKg3Zk85ziZMhH9_t_X_s-x5-g1A65UNg41G47tRmcZtItUnFERLJrY2bt9ANQjiDBhyAPV96fb-2czxC7QJf8F0Ae6FS5oYobry1A-xoU6y2ftY2i2LVm5uPyJPiNp3c-vXVq7Spto23bRaVBy4csHXaLFJx3HZCbYSqagKt2KHrkLi5a5grLLznvibSyrkmUiSHuOm09YS_trtWCSh1il2kDrR1KvqgG0sXiS2K5VLvuZzsdXoZSpQKW0l-YZBJPPe15VLkKhKEpWWQoOvR_uTf2pLILlGiFaGih9OinSYGq-XyWKxHDTIfXoc-qgvGYAWr9hHp4SU3uVAMlu6bf8ESlv2JPqLJpD5FF3YD-Ltdzfy9UbTPGZwKQb7doyjLGewlTw7r72fsllEqDLZ9zCDRsi7VQ1qff11WHnASKRUMXn65mUp-jnrzarn8qbfmvGJdNr1hr02KhsGqOoPVUqR35PY8OeRG1yplcORm4hLyb1LF01SonMHq4bLI8FTU9jHOObLivxbQu-31-Um5edtCd_KN-XTy3QTtocXKQxIttfFcs4FrphW58MjgZaA0TgCW3e9j7e8T22siXY7F-vj6-jpmUv2QSO_UzcUMuvFrRhQzXgp5YSBUgUbQM_v7gyGD5fzle0X4PHTEc6nH7DeLbjSDWVDqVGQC04C5h_r6fv0fOcNcLckIAAA=)
- [After](/playground/untitled#H4sIAAAAAAAAA31UXa_bNgz9K6zb1QkWO8luC-wqcYY9DBiw177d3AfFpm0tsmRIdD5m5L8Psi3nqy0MJBbFQx4ekm6DXEi0AXtrA8UrDFjwZ10Hs4DOtTvYA0rCYBZY3ZjUWdY2NaKmzVZtSVS1NgQtkEj3cIHc6ArCHhOutsr5SCSgEiuEBD5Z4oSTMONmH05X_rpCa3mB9urxFh5RprpCIA2mUZiWnD6EMwipFBaEBQ615Gl3X3JVgG4IuMqAuNwD37mjw9nwfXpD5CDw6CgPpk-Y55hSXBucTKaQbKB15i15Rqv-mGplCXhD2qZGSwnJGAk-fx7fY53nFulvFEVJ8OvV3qO-6Ro2j8bBOYKvi4HUlkQOk2uyqSe1JSfzZBpTieqer3uesk0Ws-9nm6486uJfL-7v4qXKG5WS0MpJm0n8B8-ZPqoJHlDRSMex7CzxHs-QJAmEfylCE94Q7oUjPBEk0DsTNwVSfOCywZGHi_XBuU3BIDVGjVpcewEJvMVx7I-zLuz7GOI5OiQQhnf1PVRHuigkTka-fkyHf1dRN6nwB4TSCRcCG0yrId56fl0Htc7EAVLJrU3at9CNbDiDFhyAPQe9vF-6JbpBbQPfr20AO6Ey5sY9ab21B2xpXS43fivW83I5mNuPyNPyuk7c-veLV2ldb1pvW89rD5w7YOe0nmfisOmFWgtVNwRa7fsBSNq7ebjA3DvuGiKtQKtUinSftL2ynu637tTpAJXOsM_TYzZOQ59ybekssUOxQuodl5Odzs5jgzJha8nPDHKJp6GzXIpCRYKwsgxSdBM43PzbWBL5OUq1IlT0cFt2q8BguVgcytXNeMTjag9ZXTIGS1h2X4ABXnFTCMVg4Z74K1awGG70AU0u9TE6syvAx3Yd83GjaFcwOJaC_CJEUV4w2Eme7lc_rti9Rpkw2E0xg1TLplIPZX35fVF7wFFkVDJ4-e1qqvgpGszLxeKXwVrwmvXVDIadNhkaBsv6BFZLkd2R2_F0XxjdqIzBgZuJK8h_UGqeZUIVDJYPwSLDM9HYxzynyIr_OsDgttOnJ-XiboTu5Lvl08t3FXSAlksPSbXUxnPNR665VuTSI4OXkdJtAbDofx97f1_YThPp6lasj6-vr7dM6p8SGZz6vZhBv3ztDcWcV0KeGQhVohH0zP7-YqxgEb_8qAlfxol4bvUt-_W8X81gFlQ6E7nALGBkGry8X_4HgI5CkEQIAAA=)

<!-- prettier-ignore -->
```svelte
<script>
	import { ---beforeUpdate, afterUpdate,--- tick } from 'svelte';

	---let updatingMessages = false;---
	let theme = +++$state('dark')+++;
	let messages = +++$state([])+++;

	let viewport;

	---beforeUpdate(() => {---
	+++$effect.pre(() => {+++
		---if (!updatingMessages) return;---
		+++messages;+++
		const autoscroll = viewport && viewport.offsetHeight + viewport.scrollTop > viewport.scrollHeight - 50;

		if (autoscroll) {
			tick().then(() => {
				viewport.scrollTo(0, viewport.scrollHeight);
			});
		}

		---updatingMessages = false;---
	});

	function handleKeydown(event) {
		if (event.key === 'Enter') {
			const text = event.target.value;
			if (!text) return;

			---updatingMessages = true;---
			messages = [...messages, text];
			event.target.value = '';
		}
	}

	function toggle() {
		theme = theme === 'dark' ? 'light' : 'dark';
	}
</script>

<div class={{ dark: theme === 'dark' }}>
	<div bind:this={viewport}>
		{#each messages as message}
			<p>{message}</p>
		{/each}
	</div>

	<input +++onkeydown+++={handleKeydown} />

	<button +++onclick+++={toggle}> Toggle dark mode </button>
</div>
```
