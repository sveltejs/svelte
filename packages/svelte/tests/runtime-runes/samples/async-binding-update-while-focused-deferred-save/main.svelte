<script lang="ts">
	let q = $state('');
	let dirty = $state(false);
	let resolvers = new Map<string, () => void>();

	$effect(() => {
		const value = q;
		queueMicrotask(() => {
			if (value !== value.toUpperCase()) q = value.toUpperCase();
		});
	});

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
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
