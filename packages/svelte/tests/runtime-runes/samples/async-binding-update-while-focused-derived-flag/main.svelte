<script lang="ts">
	let q = $state('');
	let dirty = $state(false);
	let draft = $derived({ text: q, dirty });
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
	bind:value={
		() => draft.text,
		(value) => {
			q = value;
			dirty = true;
		}
	}
/>
<span>{draft.dirty ? 'unsaved' : 'saved'}</span>
<button onclick={() => (dirty = false)}>save</button>
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
