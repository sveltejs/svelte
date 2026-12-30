<script lang="ts">
	import { writable } from 'svelte/store';
	import List from './List.svelte';

	let items = $state.raw([{ id: 1 }]);
	const filter = writable({ limit: 2 });
</script>

<button onclick={() => (items = [...items, { id: 2 }])}>append</button>
<button onclick={() => filter.set({ limit: 1 })}>filter</button>
<List {items} filter={$filter} />
