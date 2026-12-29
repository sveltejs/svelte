<script lang="ts">
	import Child from './Child.svelte';

	let navigated = $state(false);
	let object = $state<{ text: string } | null>({ text: 'hello' });
</script>

<button onclick={() => (navigated = true)}>navigate</button>

<output>
	{#if navigated}
		<Child name="inline" />
	{:else}
		<i {@attach () => () => (object = null)}></i>
	{/if}

	{#if object!.text}
		<p>hello</p>
	{/if}
</output>
