<script lang="ts">
	let resolve: (value: string) => void;
	const promise = new Promise<string>((fulfil) => (resolve = fulfil));

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}
</script>

<button onclick={() => resolve('done')}>resolve</button>

<output>
	<svelte:boundary>
		<p>{await promise}</p>

		{#snippet pending()}
			<p out:out_fails>loading</p>
		{/snippet}
	</svelte:boundary>
</output>
