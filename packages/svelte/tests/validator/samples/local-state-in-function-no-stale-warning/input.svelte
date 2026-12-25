<script>
	let a = $state(0);

	// `x` is recreated on every call, so reading it here is fine
	function compute() {
		let x = $state(0);
		x = a;
		return x;
	}

	// same for state declared inside a reactive closure
	$effect(() => {
		let y = $state(0);
		y = a;
		console.log(y);
	});

	// raw state declared inside a function is fine too
	function compute_raw() {
		let z = $state.raw(0);
		z = a;
		return z;
	}

	// a top-level state read outside a closure still warns
	let top = $state(0);
	top = 1;
	const initial = top;
</script>

<p>{compute()} {compute_raw()} {initial}</p>
