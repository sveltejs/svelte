<script lang="ts">
	let q = $state('');
	let dirty = $state(false);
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

	let name = $state('');
	let shown = $derived(name);

</script>

<input
	bind:value={
		() => q,
		(value) => {
			q = value;
			dirty = true;
		}
	}
/>
<span>{dirty ? 'unsaved' : 'saved'}</span>
<button onclick={() => (dirty = false)}>save</button>
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>

<input
	bind:value={() => shown, (value) => (name = value)}
	onkeydown={(e) => e.key === 'Escape' && (name = '')}
/>
<svelte:boundary>
	<b>{await search(name)}</b>

	{#snippet pending()}
		<b>loading...</b>
	{/snippet}
</svelte:boundary>
