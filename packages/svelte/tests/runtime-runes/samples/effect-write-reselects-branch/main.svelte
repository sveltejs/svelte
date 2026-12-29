<script lang="ts">
	import Child from './Child.svelte';
	import Writer from './Writer.svelte';

	let go = $state(false);
	let content = $state.raw<typeof one | null>(one);
</script>

{#snippet one()}
	{#if go}<Child name="one" />{/if}
{/snippet}

{#snippet two()}
	{#if go}<Child name="two" />{/if}
{/snippet}

<button onclick={() => (go = true)}>go</button>

<Writer write={() => go && (content = null)} />
<Writer write={() => go && (content = two)} />

<output>
	{#if content}
		<div></div>
		{@render content()}
	{/if}
</output>
