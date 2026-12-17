<script lang="ts">
	let n = $state(0);
	let item = $derived.deep({ n: 0 });

	function reset() {
		return ({ n, rows: [item] = $state.deep([{ n }]) } = { n: 1 });
	}

	const result = reset();
</script>

<output>{n} {item.n} {result.n}</output>
