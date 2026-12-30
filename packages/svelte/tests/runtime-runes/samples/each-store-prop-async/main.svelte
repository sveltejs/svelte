<script lang="ts">
	import { writable } from 'svelte/store';
	import List from './List.svelte';

	const items = writable([{ id: 1, count: 0 }]);

	async function visible(rows: { id: number; count: number }[]) {
		return rows.filter((row) => row.id > 0);
	}
</script>

<button onclick={() => $items[0].count++}>increment</button>
<svelte:boundary>
	<List items={await visible($items)} />
	<List items={$items} />
	{#snippet pending()}loading{/snippet}
</svelte:boundary>
