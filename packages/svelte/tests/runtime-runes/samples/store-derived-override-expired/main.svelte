<script lang="ts">
	import { writable, type Writable } from 'svelte/store';

	const a = writable(1);

	let data = $state.raw({ store: a });
	let store: Writable<number> | null = $derived(data.store);
</script>

<button onclick={() => (store = null)}>disconnect</button>
<button onclick={() => (data = { store: a })}>reload</button>
<button onclick={() => a.update((n) => n + 1)}>update</button>

{#if store}<p>{$store}</p>{/if}
