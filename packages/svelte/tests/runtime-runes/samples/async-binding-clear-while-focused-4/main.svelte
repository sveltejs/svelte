<script>
	let query = $state('');

	/** @type {Array<() => void>} */
	let resolvers = [];

	/** @param {string} q */
	function search(q) {
		const { promise, resolve } = Promise.withResolvers();
		resolvers.push(() => resolve(q ? `results for "${q}"` : 'type to search'));
		return promise;
	}

	export function resolve(/** @type {number} */ i) {
		resolvers[i]();
	}
</script>

<input
	bind:value={query}
	onkeydown={(e) => {
		if (e.key === 'Escape') query = '';
	}}
/>

<svelte:boundary>
	<p>{await search(query)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>

<p>query: {JSON.stringify(query)}</p>
