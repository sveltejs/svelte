<script lang="ts">
	let show = $state(true);
	let rows = $state([1, 2, 3]);

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}

	function animate_fails(node: Element, rects: { from: DOMRect; to: DOMRect }): never {
		throw new Error('animate failed');
	}
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => rows.reverse()}>reverse</button>

<output>
	<svelte:boundary>
		{#if show}<p out:out_fails>shown</p>{/if}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>

<output>
	<svelte:boundary>
		{#each rows as row (row)}<div animate:animate_fails>{row}</div>{/each}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>
