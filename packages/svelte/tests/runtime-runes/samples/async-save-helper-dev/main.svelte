<script lang="ts">
	let count = $state(10);
	const items = Promise.resolve([1, 2, 3]);

	async function plus_one(n: number) {
		return (await Promise.resolve(n)) + 1;
	}

	async function make_derived() {
		const value = $derived((await Promise.resolve(1)) + count);
		return () => value;
	}

	const a = $derived((await items).length + (await plus_one(1)) + count);
	const b = $derived([plus_one((await items).length), count]);
	const get_c = await make_derived();
</script>

<button onclick={() => (count += 1)}>inc</button>
<output>{a} {b[1]} {get_c()}</output>
