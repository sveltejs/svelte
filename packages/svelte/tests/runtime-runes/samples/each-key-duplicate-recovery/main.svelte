<script lang="ts">
	let items = $state([{ id: 1, text: 'a' }]);
	let count = $state(0);
</script>

<button onclick={() => items = [{ id: 1, text: 'b' }, { id: 1, text: 'c' }]}>replace</button>
<button onclick={() => count++}>{count}</button>
<button onclick={() => items.shift()}>remove duplicate</button>

<output>
	{#each items as item (item.id)}
		<span>{item.text}</span>
	{/each}
</output>
