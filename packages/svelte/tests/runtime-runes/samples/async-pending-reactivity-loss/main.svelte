<script lang="ts">
	let value = $state('');

	async function read(value: string) {
		await Promise.resolve();
		return value;
	}
</script>

<button onclick={() => value = 'preview'}>select</button>
<button onclick={() => value = ''}>clear</button>

<svelte:boundary>
	{const src = $derived(await read(value))}
	{#if $effect.pending() > 0}<span>loading</span>{/if}
	<output>{src}</output>
	{#snippet pending()}<p>pending</p>{/snippet}
</svelte:boundary>
