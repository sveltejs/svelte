<script>
	import Unblocked from './Unblocked.svelte';
	let { ready, store } = $props();
	const s = await Promise.resolve(store);
	function fail() {
		throw new Error('boom');
	}
</script>

<svelte:boundary>
	{@const show = await ready}
	{#if show}{$s}{/if}
	{fail()}
	{#snippet failed()}failed{/snippet}
</svelte:boundary>

<Unblocked {ready} {store} />
