<script lang="ts">
	let key = $state<string | null>('x');
	const detail = $derived(key ? { key } : null);

	let resolvers: Array<() => void> = [];

	function delay() {
		return new Promise<string>((resolve) => resolvers.push(() => resolve('done')));
	}
</script>

<button onclick={() => (key = null)}>null</button>
<button onclick={() => (key = '')}>empty</button>
<button onclick={() => resolvers.shift()?.()}>resolve</button>

<output>
	{#if detail}
		{#if detail.key}{detail.key}{/if}
	{:else}
		{await delay()}
	{/if}
</output>
