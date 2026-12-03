<script lang="ts">
	const items = $state([{ id: 1 }]);

	function send(node: Element, params: { key: number }) {
		console.log(`out ${params.key}`);
		return { duration: 100 };
	}
</script>

<button onclick={() => items.pop()}>pop</button>

<output>
	{#if items.length > 0}
		<span out:send={{ key: items[0].id }}>{items[0].id}</span>
	{/if}
</output>
