<script>
	import { fade } from 'svelte/transition';

	let rows = $state([
		{ name: 'a', selected: ['x'] },
		{ name: 'b', selected: [] }
	]);
</script>

<button onclick={() => rows.shift()}>remove first</button>

{#each rows as row (row.name)}
	<p out:fade={{ duration: 100 }}>
		<input type="checkbox" value="x" bind:group={row.selected} />
		<input type="checkbox" value="y" bind:group={row.selected} />
		{row.name}: {row.selected.join(',')}
	</p>
{/each}
