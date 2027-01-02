<script>
	let dep = 1;
	function compute() {
		return dep * 2;
	}
	let a = 1;
	let x = $derived((dep, compute()));
	let y = $state((1, (2 + 3)));
	let z = $derived((() => 1, a));
	
	
	
</script>

<p>{x} {y} {z}</p>
