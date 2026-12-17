<script lang="ts">
	import { fade } from 'svelte/transition';

	let show = $state(true);
	let show_nested = $state(true);
	let show_unguarded = $state(true);
	let show_restored = $state(true);
	let rows = $state([1, 2, 3]);
	let items = $state([1, 2, 3]);

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}

	function out_restores_and_fails(node: Element): never {
		show_restored = true;
		throw new Error('out failed');
	}

	function out_fails_for_3(node: Element, item: number) {
		if (item === 3) throw new Error('out failed for 3');
		return fade(node, { duration: 100 });
	}

	function animate_fails(node: Element, rects: { from: DOMRect; to: DOMRect }): never {
		throw new Error('animate failed');
	}
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => (show_nested = false)}>hide nested</button>
<button onclick={() => (show_unguarded = false)}>hide unguarded</button>
<button onclick={() => (show_restored = false)}>hide restored</button>
<button onclick={() => rows.reverse()}>reverse</button>
<button onclick={() => (items = [2, 3])}>remove 1</button>
<button onclick={() => (items = [1, 2])}>bring back 1, remove 3</button>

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
				<p out:fade|global={{ duration: 100 }}>sibling</p>
				<p out:out_fails|global>shown</p>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_restored}
		<div>
			<svelte:boundary>
				<p out:fade|global={{ duration: 100 }}>sibling</p>
				<p out:out_restores_and_fails|global>shown</p>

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

<output>
	<svelte:boundary>
		{#each items as item (item)}<p in:fade={{ duration: 100 }} out:out_fails_for_3={item}>{item}</p>{/each}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>
