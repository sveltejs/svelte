<script>
	let text = $state('AC');
</script>

<input bind:value={() => text, (v) => (text = v.toUpperCase())} />
<p>{text}</p>
