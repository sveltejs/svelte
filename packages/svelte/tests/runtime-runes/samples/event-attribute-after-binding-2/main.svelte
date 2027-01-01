<script lang="ts">
	let open = $state(false);

	function toggle() {
		console.log(open);
	}
</script>

<details bind:open ontoggle={toggle}>
	<!-- The child snippet must not shadow the event handler -->
	{#snippet toggle()}
		<summary>summary</summary>
	{/snippet}

	{@render toggle()}
</details>
