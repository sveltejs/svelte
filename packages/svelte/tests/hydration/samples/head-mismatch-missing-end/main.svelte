<script lang="ts">
	let { visible } = $props();
</script>

<svelte:head>
	{#if visible}
		<meta name="description" content="Client description" />
	{/if}
</svelte:head>

<p>Content</p>
