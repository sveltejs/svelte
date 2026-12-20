<script>
	let x = $state({});
	let y = $state({});
	for (x of [{ a: 1 }]) {}
	for ({ y } of [{ y: { a: 1 } }]) {}
</script>

<p>{x.a} {y.a}</p>
