<script>
	let nothing = $state();
	const rest = {};
	const with_value = { value: undefined };
	const with_default_value = { defaultValue: undefined };
</script>

<select>
	<option>a</option>
	<option value={nothing}>b</option>
	<option>{nothing}</option>
</select>

<select multiple value={nothing}>
	<option value={nothing}>a</option>
</select>

<select value={nothing}>
	<option>a</option>
	<option value={nothing}>b</option>
</select>

<select defaultValue={nothing}>
	<option>a</option>
	<option value={nothing}>b</option>
</select>

<select {...rest}>
	<option>a</option>
	<option value={nothing}>b</option>
</select>

<select {...with_value}>
	<option>a</option>
	<option value={nothing}>b</option>
</select>

<select {...with_default_value}>
	<option>a</option>
	<option value={nothing}>b</option>
</select>

<svelte:element this={'select'} {...rest}>
	<option>a</option>
	<option value={nothing}><span>b</span></option>
</svelte:element>

<svelte:element this={'SELECT'} {...rest}>
	<option>a</option>
	<option value={nothing}>b</option>
</svelte:element>
