<script lang="ts">
	import { writable } from 'svelte/store';
	import List from './List.svelte';

	const groups = writable([{ items: [{ id: 1, count: 0 }] }]);
</script>

<button onclick={() => $groups[0].items[0].count++}>increment</button>
{#each $groups as group}
	<List items={group.items} />
{/each}
