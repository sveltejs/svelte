<script lang="ts">
	let q = $state('');
	let count = $state(0);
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

<!-- a capturing handler runs before `bind:value`, inside the same batch -->
<input oninputcapture={() => count++} bind:value={q} />
<span>{count}</span>
<!-- a handler that throws must not leave later writes looking like they came from a handler -->
<button
	onclick={() => {
		throw new Error('oops');
	}}>throw</button
>
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
