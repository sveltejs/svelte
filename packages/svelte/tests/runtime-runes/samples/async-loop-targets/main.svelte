<script lang="ts">
	let last = $state('initial');
	let key = $state('initial');

	const items = await Promise.resolve(['a', 'b']);
	for (last of items) {}
	for (key in await Promise.resolve({ c: 1 })) {}
	for (var value of items) {}
	for (var name in { d: 1 }) {}
</script>

<output>{last}</output>
<output>{key}</output>
<output>{value}{name}</output>
