<script lang="ts">
	let q = $state('AC');
	let text = $state('');
	let dirty = $state(false);
	let draft = $derived({ text, dirty });
	let resolvers = new Map<string, () => void>();

	function search(value: string) {
		if (value === 'AC' || value === 'ABC' || value === '') return value;
		const { promise, resolve } = Promise.withResolvers<string>();
		resolvers.set(value, () => resolve(value));
		return promise;
	}

	export function resolve(value: string) {
		resolvers.get(value)?.();
	}
</script>

<input bind:value={q} oninput={() => (q = q.toUpperCase())} />
<input
	bind:value={
		() => draft.text,
		(v) => {
			text = v;
			dirty = true;
		}
	}
	oninput={() => (text = text.toUpperCase())}
	onkeydown={(e) => e.key === 'Enter' && (dirty = false)}
/>
<svelte:boundary>
	<p>{await search(q)}</p>
	<span>{await search(text)} {draft.dirty ? 'unsaved' : 'saved'}</span>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
