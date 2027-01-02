<script>
	import Child from './Child.svelte';

	let { ...rest } = $props();
</script>

<Child toString="c" constructor="d" {...rest} />
