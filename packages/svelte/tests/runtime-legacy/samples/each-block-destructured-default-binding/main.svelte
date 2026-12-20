<script>
	export let array = [{ value: '' }, {}];
	export let nested = [{ item: { name: 'Alice' } }];
</script>

{#each array as { value = "hello" }}
	<input bind:value />
{/each}

{#each nested as { item: { name } = {} }}
	<input bind:value={name} />
	<p>{name}</p>
{/each}
