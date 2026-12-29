<script>
	let checked = $state(false);
</script>

<input {...{ type: 'text' }} bind:checked />
<output>{checked}</output>
