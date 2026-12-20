<script lang="ts">
	let item = $derived({ count: 0 });
	let calls = 0;

	function reset(data: { items?: { count: number }[] }) {
		({ items: [item] = [{ count: ++calls }] } = data);
	}

	async function load() {
		({ items: [item] = await Promise.resolve([{ count: 2 }]) } = {});
	}

	reset({ items: [{ count: 10 }] });
	reset({});
</script>

<button onclick={load}>load</button>
<output>{item.count}</output>
