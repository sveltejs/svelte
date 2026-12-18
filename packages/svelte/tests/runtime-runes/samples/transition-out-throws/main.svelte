<script lang="ts">
	import { mount, unmount } from 'svelte';
	import { fade } from 'svelte/transition';
	import Child from './Child.svelte';

	let show = $state(true);
	let items = $state([1, 2, 3]);
	let count = $state(0);
	let rows = $state([1]);
	let broken = $state(false);

	let host: HTMLElement;
	let unmounted = $state('');

	function remount() {
		const child = mount(Child, { target: host });
		unmount(child, { outro: true }).then(
			() => (unmounted = 'resolved'),
			(error) => (unmounted = error.message)
		);
	}

	function load() {
		if (broken) throw new Error('load failed');
		return 'loaded';
	}

	function out_fails(node: Element, item?: number) {
		if (item === 2) return fade(node, { duration: 100 });
		throw new Error('out failed');
	}
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => (items = [3])}>remove</button>
<button onclick={() => count++}>count</button>
<button onclick={remount}>unmount</button>
<button onclick={() => (rows = [])}>clear</button>

<output>
	{#if show}<p out:out_fails>{count}</p>{/if}
</output>

<output>
	{#each items as item (item)}
		<p out:out_fails={item}>{item}: {count}</p>
	{/each}
</output>

<div bind:this={host}></div>
<output>{unmounted}</output>

<output>
	{#each rows as row (row)}<p out:out_fails>{row}</p>{:else}<p>empty</p>{/each}
</output>

<output>
	<svelte:boundary>
		<button onclick={() => (broken = true)}>{load()}</button>

		{#snippet failed(error, reset)}
			<button
				out:out_fails
				onclick={() => {
					broken = false;
					try {
						reset();
					} catch {}
				}}>retry</button
			>
		{/snippet}
	</svelte:boundary>
</output>
