<script>
	let pending = $state(undefined);
</script>

<svelte:boundary pending={pending}>
	<p id="unquoted">ok</p>
</svelte:boundary>

<svelte:boundary pending="{pending}">
	<p id="quoted">ok</p>
</svelte:boundary>
