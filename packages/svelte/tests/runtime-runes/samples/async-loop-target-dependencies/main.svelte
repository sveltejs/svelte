<script lang="ts">
	const rows = $state([{ name: 'initial' }]);
	let current = $state();
	for (current of rows) break;

	async function enrich() {
		await Promise.resolve();
		current.name = 'updated';
	}

	await enrich();

	const cache = new Map([['a', {}]]);
	let id;
	let latest = $state(0);
	const changes = await Promise.resolve([['a', 42, 10]]);
	for ([id, cache.get(id).value, latest] of changes) {}
</script>

<output>{rows[0].name} / {current.name}</output>
<output>{latest}</output>
