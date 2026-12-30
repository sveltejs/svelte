<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let q = $state<string>();

	function search(value: string | undefined, signal: AbortSignal) {
		if (!value) return 'empty';
		return new Promise<string>((_, reject) => {
			signal.addEventListener('abort', () => reject(signal.reason));
		});
	}
</script>

<input defaultValue="start" bind:value={q} onkeydown={(e) => e.key === 'Escape' && (q = '')} />
<svelte:boundary>
	<p>{await search(q, getAbortSignal())}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
