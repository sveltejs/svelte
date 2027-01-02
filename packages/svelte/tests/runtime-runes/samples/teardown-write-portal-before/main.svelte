<script lang="ts">
	import type { Snippet } from 'svelte';
	import Page from './Page.svelte';
	import Portal from './Portal.svelte';

	const portal: { content: Snippet | null } = $state({ content: null });
	let layout = $state(true);
	let name = $state('one');
</script>

<button
	onclick={() => {
		layout = false;
		name = 'two';
	}}>go</button
>

{#snippet page()}
	{#key name}
		<Page {name} />
	{/key}
{/snippet}

<output>
	{@render portal.content?.()}
	{#if layout}
		<Portal {portal}>{@render page()}</Portal>
	{:else}
		{@render page()}
	{/if}
</output>
