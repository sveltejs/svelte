<script lang="ts">
	import { flushSync } from 'svelte';
	import { fade } from 'svelte/transition';

	let requested = $state(false);
	let leaving = $state(false);
	let reset = $state(false);

	$effect(() => {
		leaving = requested;
	});
</script>

<button onclick={() => (requested = true)}>leave</button>
{#if !leaving}
	<span out:fade={{ duration: 0 }} onoutrostart={() => flushSync(() => (reset = true))}>page</span>
{/if}
<output>
	{#each reset ? ['a', 'c'] : leaving ? ['b', 'a'] : ['a', 'b'] as item (item)}
		<b>{item}</b>
	{/each}
</output>
