<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
	let portal = $state(true);
</script>

<button onclick={() => (count = 1)}>increment</button>

<output>
	{#if !count}
		<i {@attach () => () => (portal = false)}></i>
	{/if}

	{#if portal}
		{#if count}
			<Child {count} />
		{/if}
	{/if}
</output>
