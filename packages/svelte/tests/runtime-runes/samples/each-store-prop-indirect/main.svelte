<script lang="ts">
	import { writable } from 'svelte/store';
	import List from './List.svelte';

	const data = writable({ items: [{ id: 1, count: 0 }] });

	function increment() {
		data.update((value) => {
			value.items[0].count++;
			return value;
		});
	}
</script>

<button onclick={increment}>increment</button>
<List {...$data} data={$data} editable={$data.items} filtered={$data.items.filter((row) => row.id > 0)} />
