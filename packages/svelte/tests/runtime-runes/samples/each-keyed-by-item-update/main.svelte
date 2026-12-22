<script>
	let items = $state([{ count: 0 }]);
</script>

{#each items as item (item)}
	<button onclick={() => item.count++}>{item.count}</button>
{/each}
