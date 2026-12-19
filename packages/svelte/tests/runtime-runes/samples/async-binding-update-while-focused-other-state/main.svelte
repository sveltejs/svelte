<script lang="ts">
	let q = $state('initial');
	let trimmed = $state(false);
	let resolvers = new Map<string, () => void>();

	function search(value: string) {
		if (value === 'initial' || value === '') return value;
		const { promise, resolve } = Promise.withResolvers<string>();
		resolvers.set(value, () => resolve(value));
		return promise;
	}

	export function resolve(value: string) {
		resolvers.get(value)?.();
	}

	function update(value: string) {
		trimmed = value !== value.trim();
		q = value.trim();
	}
</script>

<input bind:value={() => q, update} onkeydown={(e) => e.key === 'Escape' && (q = '')} />
{#if trimmed}<span>spaces removed</span>{/if}
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
