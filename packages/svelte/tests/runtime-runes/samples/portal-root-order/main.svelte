<script lang="ts">
	import Child from './Child.svelte';

	let data = $state<{ items: string[] } | null>({ items: ['a', 'b'] });
	let output: HTMLOutputElement;
</script>

<output bind:this={output}></output>

{#if data}
	<Child target={output} items={data.items} onready={() => (data = null)} />
{/if}
