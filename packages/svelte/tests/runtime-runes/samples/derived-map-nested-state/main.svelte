<script>
	import { untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';

	const cache = new SvelteMap();

	/** @param {number} id */
	function create_entry(id) {
		let current = $state.raw();

		Promise.resolve().then(() => {
			current = `item-${id}`;
		});

		return {
			get current() {
				return current;
			},
			set current(value) {
				current = value;
			}
		};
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
