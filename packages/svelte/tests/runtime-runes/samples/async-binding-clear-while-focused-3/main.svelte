<script>
	let text = $state('');
	let count = $state(/** @type {number | null} */ (null));

	/** @type {Array<() => void>} */
	let resolvers = [];

	/** @param {unknown} q */
	function search(q) {
		const { promise, resolve } = Promise.withResolvers();
		resolvers.push(() => resolve(q));
		return promise;
	}

	export function resolve(/** @type {number} */ i) {
		resolvers[i]();
	}
</script>

<textarea
	bind:value={text}
	onkeydown={(e) => {
		if (e.key === 'Escape') text = '';
	}}
></textarea>

<input
	type="number"
	bind:value={count}
	onkeydown={(e) => {
		if (e.key === 'Escape') count = null;
	}}
/>

<svelte:boundary>
	<p>{await search(text)}</p>
	<p>{await search(count)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
