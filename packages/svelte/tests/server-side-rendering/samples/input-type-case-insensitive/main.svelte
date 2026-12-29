<script>
	let checked = $state(true);
	let files = $state(null);
	let value = $state('hello');
</script>

<input TYPE="CHECKBOX" bind:checked={checked} />
<input type="FILE" bind:files={files} />
<input type="FILE" bind:value={value} />
