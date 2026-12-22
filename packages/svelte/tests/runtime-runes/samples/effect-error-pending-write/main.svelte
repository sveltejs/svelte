<script lang="ts">
	let loading = $state(false);
	let bad = $state(false);

	$effect(() => {
		if (bad) {
			loading = true;
			throw new Error('oops');
		}
	});
</script>

<button onclick={() => (bad = true)}>bad</button>
<button onclick={() => (loading = !loading)}>toggle</button>

<output>
	{#if loading}
		<p>loading...</p>
	{:else}
		<p>idle</p>
	{/if}
</output>
