<script>
	import { flip } from 'svelte/animate';

	let rows = $state([1, 2]);
	let columns = $state(['red', 'blue']);
</script>

<button onclick={() => rows.reverse()}>Reverse rows</button>
<button onclick={() => columns.reverse()}>Reverse columns</button>

<svg width="200" height="200" viewBox="0 0 100 100">
	{#each rows as row, i (row)}
		<g transform="translate(10 {10 + i * 40})" animate:flip>
			{#each columns as color, j (color)}
				<rect x={j * 40} width="10" height="10" fill={color} animate:flip />
			{/each}
		</g>
	{/each}
</svg>
