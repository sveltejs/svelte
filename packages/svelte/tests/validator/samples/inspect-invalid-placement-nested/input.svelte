<script>
	let a = $state(1);
	let b = $state(2);
	$inspect(a).with(() => $inspect(b));
</script>
