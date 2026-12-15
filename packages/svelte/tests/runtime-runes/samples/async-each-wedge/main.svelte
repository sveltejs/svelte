<script lang="ts">
	const a = Promise.withResolvers<string>();
	const b = Promise.withResolvers<string>();
	const c = Promise.withResolvers<string>();
	const d = Promise.withResolvers<string>();

	let rows = $state.raw<PromiseWithResolvers<string>[]>([]);
</script>

<button onclick={() => rows = [a]}>show A</button>
<button onclick={() => rows = [b]}>show B</button>
<button onclick={() => rows = [c, d]}>show C and D</button>
<button onclick={() => rows = [c]}>show C</button>

<button onclick={() => a.resolve('A')}>resolve A</button>
<button onclick={() => b.resolve('B')}>resolve B</button>
<button onclick={() => c.resolve('C')}>resolve C</button>
<button onclick={() => d.resolve('D')}>resolve D</button>

<output>
	{#each rows as row (row)}
		{@const value = await row.promise}
		<p>{value}</p>
	{/each}
</output>
