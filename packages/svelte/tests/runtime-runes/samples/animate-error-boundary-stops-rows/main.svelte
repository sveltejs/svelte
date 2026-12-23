<script lang="ts">
	let items = $state([1, 2]);
	let detached_ticks = 0;
	let report = $state(0);

	function move(node: Element) {
		if (node.textContent === '1') throw new Error('move failed');

		return {
			duration: 500,
			tick: () => {
				if (!node.isConnected) detached_ticks += 1;
			}
		};
	}
</script>

<button onclick={() => items.reverse()}>reverse</button>
<button onclick={() => (report = detached_ticks)}>report</button>

<output>
	<svelte:boundary>
		{#each items as item (item)}<div animate:move>{item}</div>{/each}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>

<output>{report}</output>
