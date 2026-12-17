<script lang="ts">
	import Child from './Child.svelte';

	let data = $state.raw<{ id: string } | null>({ id: 'a' });
	const { promise, resolve } = Promise.withResolvers<string>();
</script>

<button onclick={() => (data = null)}>navigate</button>
<button onclick={() => resolve('b')}>resolve</button>

<output>
	<svelte:boundary>
		{#if data}
			{#if $state.eager(data === null)}
				<Child {data} />
			{/if}
		{:else}
			<p>{await promise}</p>
		{/if}
		{#snippet failed(error)}
			<p>failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
