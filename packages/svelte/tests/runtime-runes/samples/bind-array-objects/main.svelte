<script lang="ts">
	const a = { name: 'a' };
	const b = { name: 'b' };
	let selected = $state<{ name: string }[]>([]);
</script>

<input type="checkbox" value={a} bind:group={selected} />
<input type="checkbox" value={b} bind:group={selected} />
<select multiple bind:value={selected}>
	<option value={a}>a</option>
	<option value={b}>b</option>
</select>
<button onclick={() => selected[0].name = 'edited'}>Rename</button>
<output>{selected.map(item => item.name).join(', ')}</output>
