<script lang="ts">
	import { writable } from 'svelte/store';

	const position = writable<{ x: number; y?: number }>({ x: 0, y: 80 });
</script>

<div
	style="width: 100px; height: 100px; overflow: auto"
	bind:scrollLeft={$position.x}
	bind:scrollTop={$position.y}
>
	<section style="width: 500px; height: 2000px"></section>
</div>

<div style="height: 100px; overflow: auto" bind:scrollTop={$position.y}>
	<section style="height: 200px"></section>
</div>

<output>{$position.x}, {$position.y}</output>

<button onclick={() => ($position = { x: NaN })}>clear</button>
<button onclick={() => ($position.y = 1500)}>retry</button>
