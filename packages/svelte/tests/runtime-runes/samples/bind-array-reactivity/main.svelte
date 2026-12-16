<script lang="ts">
	const a = { name: 'a' };
	const b = { name: 'b' };
	let selected = $state<{ name: string }[]>([]);
</script>

<input type="checkbox" value={a} bind:group={selected} />
<select {...{ multiple: true }} bind:value={selected}>
	<option value={a}>a</option>
	<option value={b}>b</option>
</select>
<select multiple value={[...selected]}>
	<option value={a}>a</option>
</select>
<button onclick={() => selected.push(b)}>Add b</button>
<output>{selected.map(item => item.name).join(', ')}</output>
