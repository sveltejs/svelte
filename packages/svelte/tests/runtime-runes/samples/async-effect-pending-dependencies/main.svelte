<script lang="ts">
	let show = $state(false);
	const a = Promise.withResolvers<string>();
	const b = Promise.withResolvers<string>();
	const c = Promise.withResolvers<string>();
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => a.resolve('A')}>resolve a</button>
<button onclick={() => b.resolve('B')}>resolve b</button>
<button onclick={() => c.resolve('C')}>resolve c</button>

<output>
	{#if show}
		{let first = $derived(await a.promise)}
		{#if true}
			{let second = $derived(await b.promise)}
			<p>
				{const pair = first + second}
				{const last = await c.promise}
				{pair + last}
			</p>
		{/if}
	{/if}
	{$effect.pending()}
</output>
