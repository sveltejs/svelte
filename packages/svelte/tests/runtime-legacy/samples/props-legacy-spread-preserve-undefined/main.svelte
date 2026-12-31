<script>
	import Child from './Child.svelte';

	let spread = {};
</script>

<Child {...spread} />
<button on:click={() => (spread = { value: undefined })}>add undefined value</button>
