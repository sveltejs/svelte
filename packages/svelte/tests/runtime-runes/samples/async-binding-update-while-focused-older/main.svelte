<script lang="ts">
	let q = $state('');
	let clicks = 0;
	let close: HTMLButtonElement;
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

<!-- the clear comes after a nested event that another handler handles without writing state -->
<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape') {
			close.click();
			q = '';
		}
	}}
/>

<button bind:this={close} onclick={() => clicks++}>close</button>

<input bind:value={q} />
<svelte:boundary>
	<p>{await search(q)}</p>

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
