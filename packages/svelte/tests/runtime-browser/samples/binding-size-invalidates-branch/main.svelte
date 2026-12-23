<script lang="ts">
	let width = $state(0);
	let selected = $derived(width < 500 ? { name: 'mobile' } : null);
</script>

<div style="width: 600px" bind:clientWidth={width}></div>

{#if selected}
	<div {@attach () => void selected.name}></div>
{/if}

<output>{width}</output>
