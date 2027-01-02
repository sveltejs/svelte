<script>
	let rows = $state([1, 2, 3]);
</script>

<button onclick={() => rows.reverse()}>Reverse</button>

{#each rows as id (id)}
	<form>{id}<input name="contains" /></form>
{/each}

<form>
	<input name="getRootNode" />
	<input name="moveBefore" />
	{#each rows as id (id)}
		<input value={id} />
	{/each}
</form>
