<script lang="ts">
	import Child from './Child.svelte';

	let navigated = $state(false);
	let portal = $state(true);
</script>

<button onclick={() => (navigated = true)}>navigate</button>

<output>
	{#if navigated}
		<Child name="inline" />
	{:else}
		<i {@attach () => () => (portal = false)}></i>
	{/if}

	{#if portal}
		{#if navigated}
			<Child name="portal" />
		{/if}
	{/if}
</output>
