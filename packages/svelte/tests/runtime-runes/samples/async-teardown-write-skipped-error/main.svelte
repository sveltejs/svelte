<script lang="ts">
	import Child from './Child.svelte';

	let navigated = $state(false);
	let portal = $state(true);
	let object = $state<{ message: string } | null>({ message: 'hello' });
</script>

<button onclick={() => (navigated = true)}>navigate</button>

<output>
	{#if !navigated}
		<i
			{@attach () => () => {
				portal = false;
				object = null;
			}}
		></i>
	{/if}

	{#if portal}
		{#if navigated}<Child />{/if}
	{/if}

	{#if object!.message}ok{/if}
</output>
