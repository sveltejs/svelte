<script>
	let nan = NaN;
	let positive_zero = 0;
</script>

<select value={nan}>
	<option value={NaN}>NaN</option>
	<option value={1}>one</option>
</select>

<select value={positive_zero}>
	<option value={-0}>negative zero</option>
	<option value={1}>one</option>
</select>
