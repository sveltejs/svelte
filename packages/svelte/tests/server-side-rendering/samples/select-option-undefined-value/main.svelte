<script>
	let nothing = $state();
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
