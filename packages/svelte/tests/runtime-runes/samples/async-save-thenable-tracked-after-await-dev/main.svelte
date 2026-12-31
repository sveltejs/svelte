<script>
	let count = $state(0);

	const first = Promise.resolve(1);

	// like a SvelteKit remote query, this thenable reads state in its `then` getter,
	// which `await` reads synchronously — it must count as a dependency of the derived
	// even though an earlier `await` in the same expression has already resumed
	const second = {
		get then() {
			const value = count;
			return (/** @type {(value: number) => void} */ resolve) => resolve(value);
		}
	};

	const total = $derived(add(await first, await second));

	function add(/** @type {number} */ a, /** @type {number} */ b) {
		return a + b;
	}
</script>

<button onclick={() => count++}>{total}</button>
