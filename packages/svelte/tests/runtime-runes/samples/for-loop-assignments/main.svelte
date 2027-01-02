<script lang="ts">
	const items = [1, 2];
	let item = 0;
	let key = '';
	let obj = $state({ value: 0 });

	for (item of items) {}
	for (key in { a: 1 }) {}
	obj = { value: 1 };
	for ([obj.value] of [[3]]) {}
</script>

<output>{item}:{key}:{obj.value}</output>
