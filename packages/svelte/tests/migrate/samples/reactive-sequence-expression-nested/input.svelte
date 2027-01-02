<script>
	let dep = 1;
	function compute() {
		return dep * 2;
	}
	let a = 1;
	let x;
	let y;
	let z;
	$: x = (dep, compute());
	$: y = (1, (2 + 3));
	$: z = (() => 1, a);
</script>

<p>{x} {y} {z}</p>
