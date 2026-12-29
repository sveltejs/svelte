<script lang="ts">
	let { tag = 'input' } = $props();
	let x = $state(0);
</script>

<svelte:element this={tag} bind:scrollLeft={x} />
<output>{x}</output>
