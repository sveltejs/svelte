<script lang="ts">
	let multiple = $state(false);
	const mode = await Promise.resolve(false);

	async function get_mode() {
		console.log(multiple);
		return multiple;
	}
</script>

<select multiple={mode} defaultValue="B">
	<option>A</option>
	<option>B</option>
</select>

<select multiple={await get_mode()} value={null}>
	<option value="A"><span>{multiple ? 'many' : 'one'}</span></option>
	<option>B</option>
</select>

<select multiple={await !multiple} defaultValue={['B']}>
	<option>A</option>
	<option>B</option>
</select>

<button onclick={() => multiple = !multiple}>toggle</button>
