<script lang="ts">
	let y = $state(0);
	let resolvers: (() => void)[] = [];

	function delay(value: number) {
		return new Promise<number>((resolve) => resolvers.push(() => resolve(value)));
	}
</script>

<button onclick={() => resolvers.shift()?.()}>resolve</button>
<button onclick={() => (y = 137)}>set</button>

<svelte:boundary>
	<div bind:scrollTop={y}></div>
	<output>{await delay(y)}</output>

	{#snippet pending()}loading{/snippet}
</svelte:boundary>
