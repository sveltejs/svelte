<script>
	let { n } = $props();

	let a = $derived.by(() => {
		if (n > 0) throw new Error('boom');
		return n;
	});

	let b = $derived(a + 1);
	let c = $derived(b + 1);
	let d = $derived(c + 1);
	let x = $derived(a * 2);
	let y = $derived(x * 2);
	let z = $derived(y * 2);
</script>

<p>{d}</p>
<p>{z}</p>
<p>{d + z}</p>
