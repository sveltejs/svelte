<script lang="ts">
	let valid = $state(true);
	const { promise, resolve } = Promise.withResolvers<string>();
</script>

<button onclick={() => (valid = false)}>invalidate</button>
<button onclick={() => resolve('')}>resolve</button>

{await (valid ? '' : promise)}
<output>
	<svelte:boundary>
		{const value = $derived.by(() => {
			if (!valid) throw new Error('invalid');
			return 'valid';
		})}
		<svelte:boundary>
			<p>{$state.eager(value)}</p>
			{#snippet failed()}
				<p>reader failed</p>
			{/snippet}
		</svelte:boundary>
		{#snippet failed(error)}
			<p>owner failed: {error.message}</p>
		{/snippet}
	</svelte:boundary>
</output>
