<script lang="ts">
	let items = $state([1, 2, 3]);

	function flip(node: Element, { from, to }: { from: DOMRect; to: DOMRect }) {
		console.log(`${node.id} ${from.top - to.top}`);
		return { duration: 100 };
	}
</script>

<button onclick={() => (items = items.toReversed())}>reverse</button>

<!-- items directly inside a dynamic element -->
<svelte:element this={'ul'}>
	{#each items as item (item)}
		<li id="a{item}" animate:flip>{item}</li>
	{/each}
</svelte:element>

<!-- items that are dynamic elements, inside a dynamic element, with other nested content -->
<svelte:element this={'ul'}>
	{#if items.length}
		{#each items as item (item)}
			<svelte:element this={'li'} id="b{item}" animate:flip>
				<svelte:element this={'span'}>{item}</svelte:element>
			</svelte:element>
		{/each}
	{/if}
</svelte:element>

<!-- animated dynamic elements that contain animated items -->
<div>
	{#each items as item (item)}
		<svelte:element this={'ul'} id="c{item}" animate:flip>
			{#each items as inner (inner)}
				<li id="c{item}-{inner}" animate:flip>{inner}</li>
			{/each}
		</svelte:element>
	{/each}
</div>
