<script>
	let swapped = $state(false);

	function fail() {
		throw new Error('oops');
	}
</script>

{#snippet a()}a{/snippet}
{#snippet b()}b{/snippet}

<button onclick={() => (swapped = true)}>swap</button>

<output>
	<svelte:boundary failed={swapped ? b : a} onerror={() => console.log('onerror')}>
		{fail()}
	</svelte:boundary>
</output>
