<script>
	let value = $state('\nfoo');
</script>

<pre>{value}</pre>
<textarea>{value}</textarea>
<textarea value={value}></textarea>
<textarea bind:value={value}></textarea>
<textarea>
{value}</textarea>
