<script lang="ts">
	import { writable } from 'svelte/store';

	const rows = writable([{ item: { count: 6 } }]);
</script>

{#snippet row(item = { count: 1 })}
	<output>{item.count}</output>
{/snippet}

{@render row()}

{#each [{}] as { item = { count: 2 } }}
	<output>{item.count}</output>
{/each}

{#snippet list(n, [item] = [{ n }])}
	<output>{item.n}</output>
{/snippet}

{@render list(3)}

{#snippet nested({ n, items: [item] = [{ n }] })}
	<output>{item.n}</output>
{/snippet}

{@render nested({ n: 4 })}

{#each [{ n: 5 }] as { n, items: [item] = [{ n }] }}
	<output>{item.n}</output>
{/each}

<button onclick={() => $rows[0].item.count++}>increment</button>
{#each $rows as { item: { count } = { count: 0 } }}
	<output>{count}</output>
{/each}
