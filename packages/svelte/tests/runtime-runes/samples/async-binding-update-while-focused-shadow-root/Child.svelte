<script lang="ts">
	let count = $state(0);
	let focused = $state(false);

	let resolvers: Array<() => void> = [];
	let input: HTMLInputElement;

	function push(value: number) {
		const { promise, resolve } = Promise.withResolvers<number>();
		resolvers.push(() => resolve(value));
		return promise;
	}
</script>

<button
	onclick={() => {
		input?.focus();
		resolvers.shift()?.();
	}}>shift</button
>
<output>{focused}</output>

<svelte:boundary>
	<input bind:this={input} type="number" bind:value={count} bind:focused />
	<p>{await push(count)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
