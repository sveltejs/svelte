<script lang="ts">
	let page = $state(0);

	async function load(page: number) {
		await new Promise((fulfil) => setTimeout(fulfil, [10, 200, 450, 10][page]));
		return page;
	}
</script>

<svelte:head>
	<style>
		body {
			margin: 0;
		}
	</style>
</svelte:head>

<svelte:window
	bind:scrollY={() => page * innerHeight, (y) => (page = Math.floor(y / innerHeight))}
/>

<svelte:boundary>
	<div style="position: fixed">
		<output>{await load(page)}</output>
		{#each ['first', 'second', 'third', 'last'] as name, i}
			<button onclick={() => (page = i)}>{name}</button>
		{/each}
	</div>

	{#snippet pending()}{/snippet}
</svelte:boundary>

<div style="height: 350vh"></div>
