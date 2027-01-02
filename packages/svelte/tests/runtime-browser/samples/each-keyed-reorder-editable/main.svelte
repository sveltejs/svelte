<script>
	let rows = $state([1, 2, 3]);
</script>

<button onclick={() => rows.reverse()}>Reverse</button>
{#each rows as id (id)}
	<article><div contenteditable="true">Item {id}</div></article>
{/each}
