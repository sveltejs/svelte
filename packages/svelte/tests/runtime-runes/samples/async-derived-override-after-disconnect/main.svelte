<script lang="ts">
	import Child from './Child.svelte';

	const initial = Promise.withResolvers<void>();
	const update = Promise.withResolvers<void>();
	let mounted = $state(false);
	let watching = $state(true);
	let state = $state.raw({ id: 'a', query: '' });
	const params = $derived({ ...state });
	function load_query(q: string) {
		return q ? update.promise.then(() => q) : '';
	}
</script>

<button onclick={() => (mounted = true)}>mount</button>
<button onclick={() => (state = { id: 'a', query: 'x' })}>query</button>
<button onclick={() => initial.resolve()}>ready</button>
<button onclick={() => (watching = false)}>disconnect</button>
<button onclick={() => update.resolve()}>finish</button>
<button onclick={() => (state = { id: 'b', query: 'x' })}>change id</button>

<p>{await load_query(state.query)}</p>
{#if mounted}
	<section>
		<Child {params} {watching} load={(id: string) => initial.promise.then(() => id)} />
	</section>
{/if}
