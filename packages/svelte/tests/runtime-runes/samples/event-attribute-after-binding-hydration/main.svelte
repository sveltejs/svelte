<script>
	let value = $state('');
	let focused = $state(false);

	function validate(v) {
		value = v;
		if (v.length === 6) document.getElementById('pin').blur();
	}
</script>

<input
	id="pin"
	bind:focused
	onblur={() => console.log('blur', focused)}
	bind:value={() => value, validate}
/>
<p>{focused}</p>
