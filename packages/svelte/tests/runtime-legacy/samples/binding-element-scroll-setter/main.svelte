<script>
	let min;
	let max = 150;
</script>

<div bind:scrollTop={() => min, (v) => (min = Math.max(v, 50))}></div>
<div bind:scrollTop={() => max, (v) => (max = Math.min(v, 100))}></div>
<output>{min}, {max}</output>
