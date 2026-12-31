<script lang="ts">
	let x = $state(0);
	let y = $state(0);
	let reads = 0;
	const source = {
		get position() {
			reads++;
			return { x: reads, y: reads };
		}
	};

	function pick() {
		for ({ position: { x, y } } of [source]) {}
		return [x, y, reads];
	}

	const result = pick();
</script>

<output>{result.join(',')}</output>
