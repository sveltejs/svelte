<script>
	import TestInputWrapper from './TestInputWrapper.svelte';

	let value = '';
	let entity = { value: undefined };
</script>

<TestInputWrapper bind:value bind:entity />
<span>Output: {entity.value}</span>
