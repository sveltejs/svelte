<script lang="ts">
	let bad = $state(false);
	let fail_outro = $state(true);
	let errors: string[] = $state([]);

	function out_fails(node: Element) {
		if (fail_outro) throw new Error('out failed');
		return { duration: 0 };
	}

	function load() {
		if (bad) throw new Error('load failed');
		return 'content';
	}
</script>

<output>
	<svelte:boundary onerror={(error) => errors.push((error as Error).message)}>
		<button onclick={() => (bad = true)}>{load()}</button>

		{#snippet failed(error, reset)}
			<button
				out:out_fails
				onclick={() => {
					bad = false;
					reset();
				}}>{(error as Error).message}</button
			>
		{/snippet}
	</svelte:boundary>
</output>

<output>{errors.join(', ')}</output>
