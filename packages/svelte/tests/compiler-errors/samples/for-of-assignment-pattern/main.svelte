<script>
	let plain;
	let selected = $derived(0);

	for ([plain, { selected }] of [[1, { selected: 2 }]]) {}
</script>
