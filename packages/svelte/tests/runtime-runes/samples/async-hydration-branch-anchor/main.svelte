<script lang="ts">
	let outer = $state(true);
	let inner = $state(false);
</script>

<button onclick={() => (inner = true)}>show inner</button>
<button onclick={() => (outer = false)}>hide outer</button>

<output>
	{#if outer}
		{#if await Promise.resolve(inner)}<p>inner</p>{/if}
	{/if}
</output>
