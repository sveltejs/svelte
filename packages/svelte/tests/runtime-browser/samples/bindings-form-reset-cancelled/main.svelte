<script>
	let checked = $state(false);
	let text = $state('');
	let selected = $state('a');
	let cancel = $state(true);
</script>

<form
	onreset={(e) => {
		if (cancel) e.preventDefault();
	}}
>
	<input type="checkbox" bind:checked />
	<input bind:value={text} />
	<select bind:value={selected}>
		<option value="a">a</option>
		<option value="b">b</option>
	</select>
	<button type="reset">Reset</button>
</form>

<button class="allow" onclick={() => (cancel = false)}>Allow reset</button>
<p>{checked} {JSON.stringify(text)} {selected}</p>
