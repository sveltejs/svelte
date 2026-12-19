<script>
	let open = $state(false);
	let open_copy = $state(false);

	function toggle() {
		open_copy = open;
	}
</script>

<details bind:open ontoggle={toggle}>
	{#snippet toggle()}
		<summary>summary</summary>
	{/snippet}

	{@render toggle()}
</details>

<p>{open} {open_copy}</p>
