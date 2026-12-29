<script>
	let checked = $state();
	let value = $state();
	const props = { value: undefined, checked: undefined };
</script>

<input type="checkbox" bind:checked defaultChecked />
<input bind:value defaultValue="hello" />
<input type="checkbox" checked={undefined} defaultChecked />
<input value={undefined} defaultValue="hello" />
<input {...props} defaultValue="spread" defaultChecked />
<input value={null} defaultValue="null" />
<input checked={null} defaultChecked />
