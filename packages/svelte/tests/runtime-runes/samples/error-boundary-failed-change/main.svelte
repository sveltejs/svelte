<script>
	let changed = $state(false);

	function fail() {
		throw new Error('oops');
	}
</script>

{#snippet a(error, reset)}
	<button onclick={reset}>reset</button> a
{/snippet}

{#snippet b()}b{/snippet}

<button onclick={() => (changed = true)}>change</button>

<output>
	<svelte:boundary failed={changed ? b : a}>
		{fail()}
	</svelte:boundary>
</output>
