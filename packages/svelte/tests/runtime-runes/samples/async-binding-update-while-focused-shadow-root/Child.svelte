<script lang="ts">
	let count = $state(0);

	let resolvers: Array<() => void> = [];

	function push<T>(value: T) {
		const { promise, resolve } = Promise.withResolvers<T>();
		resolvers.push(() => resolve(value));
		return promise;
	}
</script>

<button onclick={() => resolvers.shift()?.()}>shift</button>

<svelte:boundary>
	<input type="number" bind:value={count} />
	<p>{await push(count)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
