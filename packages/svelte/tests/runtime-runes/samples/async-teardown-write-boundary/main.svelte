<script lang="ts">
	import Child from './Child.svelte';

	const deferred = Promise.withResolvers<string>();
	let visible = $state(true);
</script>

<button onclick={() => deferred.resolve('loaded')}>resolve</button>

<output>
	<svelte:boundary>
		<p>{await deferred.promise}</p>

		{#if visible}
			<Child name="child" />
		{/if}

		{#snippet pending()}
			<i {@attach () => () => (visible = false)}></i>
		{/snippet}
	</svelte:boundary>
</output>
