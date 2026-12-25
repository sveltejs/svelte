<script>
	let open = $state(true);
	let calls = $state(0);
</script>

<dialog
	bind:open={
		() => open,
		(value) => {
			open = value;
			calls++;
		}
	}
>
	<form method="dialog"><button class="submit">submit</button></form>
</dialog>
<button class="toggle" onclick={() => (open = !open)}>toggle</button>
<p>{open} {calls}</p>
