<script lang="ts">
	let q = $state('');
	let count = $state(0);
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
</script>

<svelte:window onkeydown={(e) => e.key === 's' && e.ctrlKey && (dirty = false)} />

<!-- a capturing handler creates the batch of each `input` event -->
<input
	oninputcapture={() => count++}
	bind:value={
		() => q,
		(value) => {
			q = value;
			dirty = true;
		}
	}
	oninput={async () => {
		await Promise.resolve();
		q = q.toUpperCase();
	}}
/>
<span>{dirty ? 'unsaved' : 'saved'}</span>
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
