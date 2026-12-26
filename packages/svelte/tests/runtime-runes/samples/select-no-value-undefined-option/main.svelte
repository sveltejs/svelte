<script lang="ts">
	let nothing = $state<string>();
</script>

<select>
	<option>a</option>
	<option value={nothing}>b</option>
</select>

<select multiple>
	<option value={nothing}>a</option>
</select>

<select defaultValue={nothing}>
	<option>a</option>
	<option value={nothing}>b</option>
</select>
