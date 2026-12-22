<script lang="ts">
	import Child from './Child2.svelte';

	let show = $state(true);
</script>

<button onclick={() => (show = !show)}>toggle</button>

<output>
	parent v2
	{#if show}
		<Child />
	{/if}
</output>
