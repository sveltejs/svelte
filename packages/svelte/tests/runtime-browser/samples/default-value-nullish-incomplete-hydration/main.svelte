<script>
	let values = $state([12, 12, 12, 12]);
	const rest = {};
</script>

<input type="number" {...{ defaultValue: undefined }} bind:value={values[0]} />
<input type="number" defaultValue={undefined} bind:value={values[1]} />
<input type="number" defaultValue={null} {...rest} bind:value={values[2]} />
<input type="number" bind:value={values[3]} />
