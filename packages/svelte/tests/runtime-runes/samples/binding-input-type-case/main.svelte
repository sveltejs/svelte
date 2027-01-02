<script>
	let checked = $state(true);
	let files = $state(null);
	let value = $state('');
	let group = $state(['a']);
</script>

<input TYPE="CHECKBOX" bind:checked />
<input type="FILE" bind:files />
<input type="FILE" bind:value />
<input TYPE="CHECKBOX" value="a" bind:group />
