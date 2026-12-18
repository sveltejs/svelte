<script lang="ts">
	let resolvers: Array<() => void> = [];

	function load<T>(value: T) {
		const deferred = Promise.withResolvers<T>();
		resolvers.push(() => deferred.resolve(value));
		return deferred.promise;
	}

	function resolve() {
		for (const fn of resolvers.splice(0)) fn();
	}

	let value = $state(0);
</script>

<button onclick={() => value++}>increment</button>
<button onclick={resolve}>resolve</button>

<svelte:boundary>
	<output>
		{#key value}
			{let title = $derived(await load(`title ${value}`))}
			<h2>{title}</h2>
		{/key}

		<p>pending: {$effect.pending()}</p>
	</output>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
