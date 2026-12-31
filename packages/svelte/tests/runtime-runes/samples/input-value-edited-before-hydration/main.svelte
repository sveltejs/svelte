<script>
	let amount = $state('');
	let name = $state('ab');
</script>

<input type="number" value={amount} defaultValue="0" />
<input minlength="5" value={name} defaultValue="default" />
