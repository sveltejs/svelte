<script>
	let allowed = $state(false);
	let locked = $state(false);
	let stuck = $state(true);
</script>

<button onclick={() => (allowed = true)}>allow</button>

<dialog bind:open={() => locked, (v) => (locked = v && allowed)}></dialog>
<dialog bind:open={() => stuck, (v) => (stuck = v || !allowed)}></dialog>

<p>{locked} {stuck}</p>
