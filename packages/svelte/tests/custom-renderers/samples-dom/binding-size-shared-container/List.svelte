<svelte:options customRenderer="../../_renderer.ts" />

<script lang="ts">
	import Child from './Child.svelte';

	let { log }: { log: (item: string, width: number) => void } = $props();
	let items = $state.raw(['b']);
</script>

<button onclick={() => (items = ['a', ...items])}>prepend</button>

{#each items as item (item)}
	<Child {item} {log} />
{/each}
