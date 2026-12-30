<script>
	import { untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';

	const cache = new SvelteMap();

	/** @param {number} id */
	function create_entry(id) {
		/** @type {{ current: string | undefined }} */
		const entry = $state({ current: undefined });

		Promise.resolve().then(() => {
			entry.current = `item-${id}`;
		});

		return entry;
	}

	/** @param {number} id */
	function get_entry(id) {
		untrack(() => {
			if (!cache.has(id)) {
				cache.set(id, create_entry(id));
			}
		});
		return cache.get(id)?.current;
	}

	let id = $state(133);
	const value = $derived(get_entry(id));
</script>

<button onclick={() => (id = 132)}>132</button>
<button onclick={() => (id = 133)}>133</button>
<p>{value ?? 'Loading...'}</p>
