<script lang="ts">
	import { fork, type Fork } from 'svelte';

	let resolvers: Array<() => void> = [];

	function load<T>(value: T) {
		const deferred = Promise.withResolvers<T>();
		resolvers.push(() => deferred.resolve(value));
		return deferred.promise;
	}

	function resolve() {
		for (const fn of resolvers.splice(0)) fn();
	}

	let count = $state(0);
	let current_fork: Fork | null = null;
</script>

<button onclick={() => (current_fork = fork(() => count++))}>fork</button>
<button onclick={() => current_fork?.commit()}>commit</button>
<button onclick={() => current_fork?.discard()}>discard</button>
<button onclick={resolve}>resolve</button>

<svelte:boundary>
	<output>
		<p>{await load(count)}</p>
		<p>pending: {$effect.pending()}</p>
	</output>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
