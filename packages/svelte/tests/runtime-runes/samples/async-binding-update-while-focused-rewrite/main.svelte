<script lang="ts">
	let query = $state('');
	let resolvers = new Map<string, () => void>();

	function search(value: string) {
		if (value === '') return value;
		const { promise, resolve } = Promise.withResolvers<string>();
		resolvers.set(value, () => resolve(value));
		return promise;
	}

	export function resolve(value: string) {
		resolvers.get(value)?.();
	}
</script>

<input
	bind:value={query}
	oninput={async () => {
		await Promise.resolve();
		query = query.toUpperCase();
	}}
/>
<svelte:boundary>
	<p>{await search(query)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
