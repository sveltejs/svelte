<script lang="ts">
	let selected = $state(null);
	const spread = { value: undefined };
</script>

<select required bind:value={selected}>
	<option value={null}>Choose one</option>
	<option value={undefined}>undefined</option>
	<option {...spread}>spread</option>
	<option value={0}>zero</option>
	<option>no value</option>
</select>
