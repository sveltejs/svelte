<script lang="ts">
	let page = $state(0);
	let mounted = $state(false);

	function mount() {
		mounted = true;
		return () => {
			mounted = false;
		};
	}
</script>

<button onclick={() => page++}>page</button>
<output>
	{#if page % 2}
		<span {@attach mount}>odd</span>
	{:else}
		<span {@attach mount}>even</span>
	{/if}
	{#each [mounted ? 'some' : 'none', `x${page}`] as item (item)}
		<b>{item}</b>
	{/each}
</output>
