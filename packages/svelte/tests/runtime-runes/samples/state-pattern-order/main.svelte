<script lang="ts">
	let n = $state(0);
	let item = $derived({ n: 0 });

	function reset() {
		return ({ n, rows: [item] = [{ n }] } = { n: 1 });
	}

	const result = reset();

	let selected = $derived(0);
	function* select(data: { row?: { n: number } }) {
		({ row: { [yield 'key']: selected } = result } = data);
	}

	const selection = select({});
	selection.next();
	selection.next('n');
</script>

<output>{n} {item.n} {result.n} {selected}</output>
