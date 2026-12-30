<script lang="ts">
	let cache = $state<{ item?: number }>({ item: 1 });

	async function check() {
		if (!('item' in cache)) return false;
		await Promise.resolve();
		return 'item' in cache;
	}
</script>

<button onclick={() => delete cache.item}>clear</button>
<output>{await check()}</output>
