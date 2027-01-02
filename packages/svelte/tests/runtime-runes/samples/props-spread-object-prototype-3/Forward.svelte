<script>
	import Child from './Child.svelte';

	let { ...rest } = $props();
</script>

<Child toString={() => 'wrong'} constructor={Object} {...rest} />
