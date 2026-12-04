<script lang="ts">
	let count = $state(10);
	const items = Promise.resolve([1, 2, 3]);

	async function plus_one(n: number) {
		return (await Promise.resolve(n)) + 1;
	}

	const a = $derived((await items).length + (await plus_one(1)) + count);
	const b = $derived([plus_one((await items).length), count]);
</script>

<button onclick={() => (count += 1)}>inc</button>
<output>{a} {b[1]}</output>
