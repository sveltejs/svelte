<script lang="ts">
	let show = $state(true);
	let items = $state([1, 2, 3]);

	function broken(_node: Element) {
		throw new Error('out failed');
	}

	function fade(_node: Element) {
		return { duration: 20 };
	}
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => (items = [3])}>trim</button>

{#if show}
	<p out:broken>if throw</p>
	<p out:fade>if fade</p>
{/if}

{#each items as item (item)}
	{#if item === 1}
		<p out:broken|global>row {item}</p>
	{:else}
		<p out:fade|global>row {item}</p>
	{/if}
{/each}
