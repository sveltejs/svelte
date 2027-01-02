<script lang="ts">
	let show = $state(false);
	const a = Promise.withResolvers<string>();
	const b = Promise.withResolvers<string>();
	$effect(() => console.log($effect.pending()));
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => a.resolve('A')}>A</button>
<button onclick={() => b.resolve('B')}>B</button>

{#if show}
	{@const first = await a.promise}
	{#if first}
		{@const name = first.toLowerCase()}
		<p>{name + await b.promise}</p>
	{/if}
{/if}
