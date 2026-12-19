<script>
	let items = [{ name: 'a' }];
</script>

{#each items as { name }}
	<input bind:value={name} />
{/each}

{#each items.filter(Boolean) as item}
	<input bind:value={item} />
{/each}

{#each items as item}
	<button on:click={() => (item = { name: 'b' })}>{item.name}</button>
{/each}

{#each items as item}
	<slot name="row" onclick={() => (item = { name: 'c' })} />
{/each}
