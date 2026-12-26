<script lang="ts">
	import { untrack } from 'svelte';

	let open = $state(false);
	let search = $state('words');
	let count = $state(1);
	const item = $derived(search ? { keys: ['a', 'b', 'c'] } : null);

	$effect(() => {
		if (open) untrack(() => (count += 1));
	});

	$effect(() => {
		if (open) search = '';
	});
</script>

<button
	onclick={() => {
		if (!open) search = 'words';
		open = !open;
	}}>toggle</button
>

<output>
	{#if open}
		{#if item}
			<p>
				{#each item.keys.slice(0, count) as key}
					<kbd>{key}</kbd>
				{/each}
			</p>
		{/if}
	{/if}
</output>
