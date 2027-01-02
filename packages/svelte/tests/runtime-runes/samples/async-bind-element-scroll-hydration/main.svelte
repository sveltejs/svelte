<script lang="ts">
	let { tag = 'input' } = $props();
	let x = $state(0);
	const initial = await Promise.resolve(80);
	let y = $state(initial);
</script>

<svelte:element this={tag} bind:scrollLeft={x} />
<div bind:scrollTop={y}></div>
<output>{x}, {y}</output>
