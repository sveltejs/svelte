<script lang="ts">
	let params = $state({ id: 1 });
	let promise = $state(Promise.resolve(0));
	let other = $state(Promise.resolve(0));

	const id = $derived(params.id);
	const query = $derived(promise);

	let resolve: (value: number) => void;
	let finish: (value: number) => void;
	let count = 0;

	function refresh() {
		count++;
		promise = new Promise((r) => (resolve = r));
		other = new Promise((r) => (finish = r));
	}
</script>

<button onclick={refresh}>refresh</button>
<button onclick={() => (params = { id: 1 })}>reload</button>
<button onclick={() => resolve(count)}>resolve query</button>
<button onclick={() => finish(count)}>finish refresh</button>
<output>{#await id && query}pending{:then value}{value}{/await} / {await other}</output>
