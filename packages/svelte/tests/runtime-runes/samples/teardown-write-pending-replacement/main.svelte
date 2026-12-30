<script lang="ts">
	import Child from './Child.svelte';

	let editing = $state(true);
	let preview = $state(true);
	const deferred = Promise.withResolvers<string>();

	function log() {
		console.log('mount');
		return () => console.log('destroy');
	}
</script>

<button onclick={() => (editing = false)}>close</button>
<button onclick={() => deferred.resolve('done')}>resolve</button>
<output>
	{#if editing}
		<i {@attach () => () => (preview = false)}></i>
	{/if}
	{#if preview}
		{#if !editing}
			<b {@attach log}><Child value={preview} /></b>
		{/if}
	{:else}
		{await deferred.promise}
	{/if}
</output>
