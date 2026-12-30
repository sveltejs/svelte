<script lang="ts">
	import { writable } from 'svelte/store';
	import List from './List.svelte';

	const items = writable([{ id: 1, count: 0 }]);
</script>

<button onclick={() => $items[0].count++}>increment</button>
<List items={$items} ids={[0]} />
