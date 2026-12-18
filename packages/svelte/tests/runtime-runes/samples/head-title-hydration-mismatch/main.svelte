<script lang="ts">
	let server = $state(true);
	let show = $state(true);

	$effect.pre(() => {
		server = false;
	});
</script>

<svelte:head>
	{#if server}
		<title>Server</title>
	{:else if show}
		<title>Client</title>
	{/if}
</svelte:head>

<button onclick={() => (show = false)}>Hide</button>
