<script lang="ts">
	let spread_type = $state(true);
	let static_type = $state(true);

	// the shape of a remote form field without a default
	const field = await Promise.resolve({
		type: 'checkbox',
		defaultChecked: undefined,
		get checked() {
			return undefined;
		}
	});
</script>

<form>
	<input name="spread_type" {...field} bind:checked={spread_type} />
	<input type="checkbox" {...field} bind:checked={static_type} />
</form>

<output>{spread_type} {static_type}</output>
