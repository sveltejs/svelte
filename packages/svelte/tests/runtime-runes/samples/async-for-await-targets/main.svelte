<script lang="ts">
	import { getContext, setContext } from 'svelte';
	import { writable } from 'svelte/store';

	setContext('key', 'ok');
	let x = $state(0);
	let y = '';
	let z = $state('');

	for await ([x = await 1, y = getContext('key')] of [[]]) {}
	for await ({ z = getContext(await 'key') } of [{}]) {}
	for await (var last of [1, 2]) {}
	for await (var { value } of [{ value: 3 }]) {}

	const store = writable({ value: 0 });
	let context = '';
	for await ([$store.value = await 1, context = getContext<string>('key')] of [[]]) {}
</script>

<output>{x}:{y}:{z}:{last}:{value}:{context}</output>
