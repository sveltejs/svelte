<script lang="ts">
	let page = $state('Page');
	const layout = await Promise.resolve('Layout');
</script>

<svelte:head>
	<title>{layout}</title>
	<title>{page}</title>
</svelte:head>

<button onclick={() => (page += '!')}>Rename</button>
