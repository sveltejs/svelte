<script lang="ts">
	let { fast, slow, items } = $props();

	const x = await fast;
</script>

{#if x}
	<p>{await slow}</p>
	{#await items}pending{:then value}{value}{/await}
{/if}
