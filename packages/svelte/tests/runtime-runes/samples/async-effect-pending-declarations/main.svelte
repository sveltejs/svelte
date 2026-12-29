<script lang="ts">
	let show = $state(false);
	const d = Promise.withResolvers<string>();
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => d.resolve('title')}>resolve</button>

<output>
	{#if show}
		{let title = $derived(await d.promise)}
		{#if true}
			{@const upper = title.toUpperCase()}
			<h2>
				{const text = upper + ' ' + title}
				{text}
			</h2>
		{/if}
	{/if}
	<p>pending: {$effect.pending()}</p>
</output>
