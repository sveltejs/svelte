<script lang="ts">
	let item = $state({ a: 0 });
	let key = $state('');
	for (item of [{ a: 1 }]) {}
	for (key in item) {}
	for ([key] of [['b']]) {}
	for ({ value: key } of [{ value: 'c' }]) {}
</script>
