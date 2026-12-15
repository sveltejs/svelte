<script lang="ts">
	import { getContext, setContext } from 'svelte';

	setContext('key', 'ok');
	let x = $state(0);
	let y = '';
	let z = $state('');

	for await ([x = await 1, y = getContext('key')] of [[]]) {}
	for await ({ z = getContext(await 'key') } of [{}]) {}
	for await (var last of [1, 2]) {}
	for await (var { value } of [{ value: 3 }]) {}
</script>

<output>{x}:{y}:{z}:{last}:{value}</output> 
