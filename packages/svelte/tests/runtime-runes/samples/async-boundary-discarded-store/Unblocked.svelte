<script>
	import { onDestroy } from 'svelte';

	let { ready, store } = $props();

	function subscribe() {
		const unsubscribe = store.subscribe(() => {});
		onDestroy(() => {
			if ($store === 'value') unsubscribe();
		});
	}

	function fail() {
		throw new Error('boom');
	}
</script>

<svelte:boundary>
	{@const ok = await Promise.resolve(true)}
	{#if await ready}{$store}{/if}
	{#if ok && await ready}{subscribe()}{/if}
	{fail()}
	{#snippet failed()}{/snippet}
</svelte:boundary>
