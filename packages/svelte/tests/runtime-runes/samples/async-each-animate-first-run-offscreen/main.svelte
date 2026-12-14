<script lang="ts">
	let show = $state(false);

	function animate(node: Element, { from, to }: { from: DOMRect; to: DOMRect }) {
		console.log(`animate ${from.top} -> ${to.top}`);
		return { duration: 100 };
	}
</script>

<button onclick={() => (show = true)}>show</button>

<output>
	{#if show}
		{#each [1, 2] as x (x)}<div animate:animate>{x}</div>{/each}
	{/if}
</output>
