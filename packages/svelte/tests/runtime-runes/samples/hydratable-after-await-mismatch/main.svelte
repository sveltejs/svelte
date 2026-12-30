<script lang="ts">
	import { hydratable } from 'svelte';

	let { environment } = $props();
	const browser = await Promise.resolve(environment === 'browser');
</script>

<output>
	{#if browser}
		<p>{hydratable('client-only', () => environment)}</p>
	{/if}
	{#each browser ? ['a', 'b'] : ['a'] as key}
		<p>{hydratable(key, () => environment)}</p>
	{/each}
</output>
