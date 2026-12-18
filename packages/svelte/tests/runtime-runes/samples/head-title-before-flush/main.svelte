<script lang="ts">
	let show = $state(true);
</script>

<svelte:head>
	{#if show}<title>Page</title>{/if}
</svelte:head>

<button onclick={() => (show = false)}>Hide</button>
