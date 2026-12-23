<script lang="ts">
	import { getAbortSignal } from 'svelte';
	import Child from './Child.svelte';

	let { enable }: { enable: () => void } = $props();

	let count = $state(0);
	let show = $state(false);

	// debounced: an aborted run never settles
	function load(n: number, signal: AbortSignal) {
		return new Promise<number>((fulfil) => {
			const timeout = setTimeout(() => fulfil(n), 30);
			signal.addEventListener('abort', () => clearTimeout(timeout));
		});
	}

	const promise = $derived(load(count, getAbortSignal()));
</script>

<button
	onclick={() => {
		show = true;
		promise; // runs before async mode turns on, in the batch that shows the child
		enable();
	}}
>
	show
</button>
<button onclick={() => count++}>count</button>

<output>
	{#if show}
		<svelte:boundary>
			<Child {promise} />

			{#snippet pending()}
				<p>pending</p>
			{/snippet}
		</svelte:boundary>
	{/if}
</output>
