<script>
	let open = $state(await Promise.resolve(false));
	let open_copy = $state(false);
	let count = $state(0);

	function ontoggle() {
		open_copy = open;
		count += 1;
	}
</script>

<details bind:open {ontoggle}>
	<summary>summary</summary>
</details>

<p>{open} {open_copy} {count}</p>
