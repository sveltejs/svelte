<script lang="ts">
	type Keys = 'a';
</script>

{#each [{ a: 1 }] as { a /* } */, b = '}' }: { [K in Keys]-?: number } & { b?: '}' }, i (a)}
	{@const [c = /[\]}]/]: [RegExp?] = []}
	<p>{a} {b} {i} {c.source}</p>
{/each}

{#await Promise.resolve({}) then { d = `}` }}
	<p>{d}</p>
{/await}

{#snippet e<T /* > */ extends ')'>(f = ')', g = { ')': ')' } /* ) */)}
	<p>{f} {g[')']}</p>
{/snippet}

{@render e()}
