<script>
	let rows = $state([1, 2, 3]);
</script>

{#each rows as id (id)}
	<div>
		{#if id === 2}
			<iframe title="Editor"></iframe>
		{:else}
			<button onclick={() => rows.reverse()}>{id}</button>
		{/if}
	</div>
{/each}
<button onclick={() => rows.reverse()}>Sort</button>
