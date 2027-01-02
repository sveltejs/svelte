<script lang="ts">
	import Child from './Child.svelte';

	let show = $state(false);
	let value = $state(0);
	const resolvers: Array<() => void> = [];

	function load(value: number) {
		const d = Promise.withResolvers<number>();
		resolvers.push(() => d.resolve(value));
		console.log(value);
		return d.promise;
	}
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => value++}>increment</button>
<button onclick={() => resolvers.shift()?.()}>resolve</button>

<svelte:boundary>
	<output>{$effect.pending()}</output>
	{#if show}
		<Child {load} {value} />
	{/if}

	{#snippet pending()}loading...{/snippet}
</svelte:boundary>
