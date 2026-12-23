<script lang="ts">
	import { mount } from 'svelte';
	import Toast from './Toast.svelte';
	import Closer from './Closer.svelte';
	import Box from './Box.svelte';

	// a deferred transition (like `crossfade`): it starts in a microtask, or when `flushSync` runs the queued tasks
	const deferred = () => () => ({ duration: 0 });

	let count = $state(0);
	let x = $state(0);
	let a = $state(true);
	let other = $state(0);
	let show = $state(false);
	const toasts: Record<string, any>[] = [];

	$effect(() => {
		for (const id of ['first', 'second']) {
			toasts.push(
				mount(Toast, { target: document.querySelector('div')!, props: { read: () => `${id} x=${x}` } })
			);
		}
	});

	$effect(() => {
		if (count > 0) other = 1;
	});

	$effect(() => {
		if (count > 0) show = true;
	});
</script>

<button
	onclick={() => {
		x = 1;
		a = false;
		count++;
	}}>go</button
>
<div></div>

{#if a}
	<p out:deferred>box</p>
	<Box write={() => (x = 5)} />
{/if}

{#if show}
	<Closer {toasts} />
{/if}
