<script lang="ts">
	let rows = $state(['']);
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

{#each rows as row, i}
	<input
		bind:value={() => row, (v) => (rows[i] = v)}
		oninput={async (e) => {
			await Promise.resolve();
			rows[i] = (e.target as HTMLInputElement).value.toUpperCase();
		}}
	/>
{/each}
<svelte:boundary>
	<p>{await search(rows[0])}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
