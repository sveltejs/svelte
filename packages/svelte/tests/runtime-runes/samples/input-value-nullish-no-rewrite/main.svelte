<script>
	let a = $state();
	let b = $state(null);
</script>

<input value={a} oninput={(e) => (a = e.currentTarget.value)} />
<input value={b} oninput={(e) => (b = e.currentTarget.value)} />
<p>{a} {b}</p>
