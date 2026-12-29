<script lang="ts">
	import type { Snippet } from 'svelte';
	import Owner from './Owner.svelte';

	let page = $state('a');
	let header = $state<HTMLElement>();
	const slot = $state<{ content: Snippet | null }>({ content: null });

	$effect(() => {
		if (header) console.log(`${page} ${header.title}`);
	});
</script>

<button onclick={() => (page = 'b')}>navigate</button>

{#key page}
	<Owner {slot}>{page}</Owner>
{/key}

<output>
	{#if slot.content}
		<header bind:this={header} title={page}>{@render slot.content()}</header>
	{/if}
</output>
