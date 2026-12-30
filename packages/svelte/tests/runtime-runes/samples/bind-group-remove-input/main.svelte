<script>
	let selected = $state(['a', 'b', 'c']);
	let items = $state(['a', 'b', 'c']);
</script>

<button onclick={() => (items = [])}>remove all</button>
{#each items as item (item)}
	<input type="checkbox" value={item} bind:group={selected} />
{/each}
<output>{selected.join(',')}</output>
