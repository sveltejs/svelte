<script lang="ts">
	let show = $state(true);
	let show_nested = $state(true);
	let show_unguarded = $state(true);
	let rows = $state([1, 2, 3]);

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}

	function animate_fails(node: Element, rects: { from: DOMRect; to: DOMRect }): never {
		throw new Error('animate failed');
	}
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => (show_nested = false)}>hide nested</button>
<button onclick={() => (show_unguarded = false)}>hide unguarded</button>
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
	{#if show_nested}
		<div>
			<svelte:boundary>
				<p out:out_fails|global>shown</p>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_unguarded}<p out:out_fails>shown</p>{/if}
</output>

<output>
	<svelte:boundary>
		{#each rows as row (row)}<div animate:animate_fails>{row}</div>{/each}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>
