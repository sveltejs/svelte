<script lang="ts">
	let items = $state([1, 2]);
	let show = $state(true);
	let count = $state(0);

	function broken(_node: Element) {
		throw new Error('out failed');
	}
</script>

<button onclick={() => count++}>count: {count}</button>
<button onclick={() => (items = [2])}>remove row 1</button>
<button onclick={() => (show = false)}>hide</button>

<output>
	{#each items as item (item)}
		<p out:broken>row {item}, count is {count}</p>
	{/each}

	{#if show}
		<p out:broken>if block, count is {count}</p>
	{/if}
</output>
