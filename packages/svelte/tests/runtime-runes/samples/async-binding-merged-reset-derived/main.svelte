<script lang="ts">
	let query = $state('');
	const pending = new Promise<string>(() => {});
	let shown = $derived(await (query ? pending : ''));
</script>

<select bind:value={() => shown, (value) => query = value} onkeydown={(e) => {
	if (e.key === 'Escape') query = '';
}}>
	<option value="">empty</option>
	<option>a</option>
</select>

<output>{shown}</output>
