<script lang="ts">
	let item = 0;
	let key = '';

	for (item of await [1, 2]) {}
	for (key in { a: 1 }) {}
</script>

<output>{item}</output><output>{key}</output>
