<script lang="ts">
	import PageA from './PageA.svelte';
	import PageB from './PageB.svelte';

	let route = $state.raw<{ component: typeof PageA | typeof PageB; data: any }>({
		component: PageA,
		data: { a: { id: 'a' } }
	});
</script>

<button onclick={() => (route = { component: PageA, data: { a: { id: 'updated' } } })}>
	update
</button>
<button
	onclick={() =>
		(route = route.component === PageA
			? { component: PageB, data: { b: 'b' } }
			: { component: PageA, data: { a: { id: 'a' } } })}
>
	navigate
</button>
<button onclick={() => (route = { component: PageA, data: {} })}>invalidate</button>

<output>
	<svelte:boundary onerror={() => console.log('boundary error')}>
		<route.component data={route.data} />

		{#snippet failed(error)}
			<p>boundary failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
