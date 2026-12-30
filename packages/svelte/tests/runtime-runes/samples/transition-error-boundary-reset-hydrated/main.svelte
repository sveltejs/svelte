<script lang="ts">
	let ready = $state(false);
	let errors: string[] = $state([]);

	function load() {
		if (!ready) throw new Error('load failed');
		return 'ready';
	}

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}
</script>

<output>
	<svelte:boundary onerror={(error) => errors.push((error as Error).message)}>
		<p>{load()}</p>

		{#snippet failed(error, reset)}
			<button
				out:out_fails
				onclick={() => {
					ready = true;
					reset();
				}}>{(error as Error).message}</button
			>
		{/snippet}
	</svelte:boundary>
</output>

<output>{errors.join(', ')}</output>
