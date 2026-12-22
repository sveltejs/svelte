<script>
	const arr = $state([1, 2]);
	[arr[0], arr[1]] = [arr[1], arr[0]];
</script>

{arr}