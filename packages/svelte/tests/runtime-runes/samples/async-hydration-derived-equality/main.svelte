<script module lang="ts">
	export const first = Promise.withResolvers<void>();
	export const second = Promise.withResolvers<void>();
</script>

<script lang="ts">
	import Child from './Child.svelte';

	let { browser = false } = $props();
	let state = $state.raw({ id: 'a', query: '' });
	const params = $derived({ ...state });

	let requests = 0;

	function load(id: string) {
		if (!browser) return id;
		return (requests++ === 0 ? first : second).promise.then(() => id);
	}
</script>

<button onclick={() => (state = { id: 'a', query: 'x' })}>change query</button>
<button onclick={() => (state = { id: 'b', query: 'x' })}>change id</button>
<Child {params} {load} />
