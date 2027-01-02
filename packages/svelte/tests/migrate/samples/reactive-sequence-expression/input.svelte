<script>
	let a = 1;
	let b = 2;
	let x;
	let y;
	let z;
	$: x = (a, b);
	$: y = (1, 2);
	$: {
		z = (a, b);
	}
</script>

<p>{x} {y} {z}</p>
