<script lang="ts">
	let rows = $state([{ id: 1, selected: ['a'], options: ['a', 'b'] }]);
</script>

{#each rows as row (row.id)}
	{#each row.options as option}
		<input type="checkbox" value={option} bind:group={row.selected} />
	{/each}
	<output>{row.selected.join(',')}</output>
{/each}
<button onclick={() => (rows = [{ id: 2, selected: ['a'], options: ['b'] }])}>Next row</button>
<button onclick={() => (rows[0].options = ['b', 'c'])}>Show B and C</button>
<button onclick={() => (rows[0].options = ['c'])}>Drop B</button>
