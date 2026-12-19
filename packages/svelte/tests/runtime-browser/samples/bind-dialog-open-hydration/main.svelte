<script>
	let a = $state(true);
	let b = $state(false);
</script>

<dialog class="a" bind:open={a}>a</dialog>
<dialog class="b" bind:open={b}>b</dialog>
<p>{a} {b}</p>
