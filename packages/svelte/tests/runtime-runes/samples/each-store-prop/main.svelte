<script lang="ts">
	import { writable } from 'svelte/store';
	import List from './List.svelte';

	const items = writable([{ id: 1, count: 0 }]);
	let plain = $state.raw([{ id: 2, count: 0 }]);

	function increment() {
		items.update((rows) => {
			rows[0].count++;
			return rows;
		});
	}
</script>

<button onclick={increment}>increment</button>
<button onclick={() => (plain = [...plain, { id: 3, count: 0 }])}>append</button>

<List items={$items} />
<List items={plain} />
