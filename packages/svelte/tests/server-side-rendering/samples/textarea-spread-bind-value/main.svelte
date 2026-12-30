<script>
	let bound = $state('bound');
	let missing = $state();
	const props = { value: 'spread' };
</script>

<textarea bind:value={bound} {...props}></textarea>
<textarea {...props} bind:value={missing}></textarea>
