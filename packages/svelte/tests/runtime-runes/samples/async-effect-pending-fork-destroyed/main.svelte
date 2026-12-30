<script lang="ts">
	import { flushSync, fork } from 'svelte';

	let resolvers: Array<() => void> = [];

	function load<T>(value: T) {
		if (value === 0) return value;
		const deferred = Promise.withResolvers<T>();
		resolvers.push(() => deferred.resolve(value));
		return deferred.promise;
	}

	let count = $state(0);
	let show = $state(true);

	function hide_and_commit() {
		const f = fork(() => count++);
		flushSync(() => (show = false));
		f.commit();
	}
</script>

<button onclick={hide_and_commit}>hide and commit</button>
<button onclick={() => resolvers.splice(0).forEach((fn) => fn())}>resolve</button>

<svelte:boundary>
	<p>pending: {$effect.pending()}</p>

	{#if show}
		<p>{await load(count)}</p>
	{/if}

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
