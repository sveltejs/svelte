<script lang="ts">
	import { fork, type Fork } from 'svelte';

	let show = $state(false);
	let f: Fork;

	async function load(id: number) {
		console.log('load', id);
		return id;
	}
</script>

<button onclick={() => f = fork(() => show = true)}>show</button>
<button onclick={() => f.commit()}>commit</button>

<svelte:boundary>
	{#if show}
		{const id = await Promise.reject('boom')}
		{const result = await load(id)}
		{result}
	{/if}

	{#snippet failed(error)}failed: {error}{/snippet}
</svelte:boundary>
