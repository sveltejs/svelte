<script>
	let a = 1;
	let b = 2;
	let x;
	let y;
	$: {
		x = a, y = b;
	}
	$: {
		x = a, console.log(a);
	}
</script>

<p>{x} {y}</p>
