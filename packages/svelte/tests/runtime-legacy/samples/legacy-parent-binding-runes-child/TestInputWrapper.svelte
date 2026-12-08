<svelte:options runes />

<script>
	import TestInput from './TestInput.svelte';

	let { value = $bindable(), entity = $bindable() } = $props();
</script>

<div>
	<TestInput bind:value bind:entity />
</div>
