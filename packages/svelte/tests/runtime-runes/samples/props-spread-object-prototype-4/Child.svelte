<script>
	import Child from './Child.svelte';

	let { depth, ...rest } = $props();
</script>

{#if depth > 0}
	<Child depth={depth - 1} {...rest} />
{:else}
	<p>{rest.toString(42)}</p>
{/if}
