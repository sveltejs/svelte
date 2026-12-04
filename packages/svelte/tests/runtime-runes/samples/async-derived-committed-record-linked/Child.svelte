<script>
	let { source, b, push } = $props();

	let runs = 0;

	let local = $derived.by(() => {
		runs++;
		const copy = $state({ ...source });
		return copy;
	});

	const initial = local.on;
</script>

<button onclick={() => (local.on = !local.on)}>toggle</button>
<button onclick={() => console.log(`runs ${runs}`)}>log</button>
<p>{initial} {local.on} {b}</p>

<svelte:boundary>
	<p>{await push('loaded')}</p>
	{#snippet pending()}<p>loading</p>{/snippet}
</svelte:boundary>
