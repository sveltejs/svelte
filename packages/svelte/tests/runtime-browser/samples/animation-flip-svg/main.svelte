<script>
	import { flip } from 'svelte/animate';

	let items = $state([0, 1]);
</script>

<button onclick={() => (items = items.length === 2 ? [2, ...items] : items.slice(1))}>Toggle</button>

<svg width="200" height="200" viewBox="0 0 100 100">
	<g transform="translate(10 10) rotate(15) scale(1.25 .8)">
		{#each items as item, i (item)}
			<g data-item={item} transform="translate(0 {i * 12})" animate:flip>
				<rect width="20" height="5" fill="none" stroke="black" />
			</g>
		{/each}
	</g>
</svg>
