<script>
	import List from "./List.svelte"
	
	let data = $state({things: [{id:1}, {id:2}]})
	
  function reloadData() {
		data = null
	}
</script>

<svelte:boundary>
	{#if data}
		<List things={data.things.map((t) => t)} />
	{/if}
	{#snippet failed(error)}
		<p>{error.message}</p>
	{/snippet}
</svelte:boundary>

<button onclick={() => reloadData()}>clear</button>
