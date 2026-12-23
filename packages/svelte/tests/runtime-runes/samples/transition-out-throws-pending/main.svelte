<script lang="ts">
	let resolve: (value: string) => void;
	const promise = new Promise<string>((fulfil) => (resolve = fulfil));

	let effect = $state('');

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}
</script>

<button onclick={() => resolve('done')}>resolve</button>
<span>{effect}</span>

<output>
	<!-- the error doesn't reach this boundary, as on main, but mustn't cut the update short either -->
	<svelte:boundary onerror={() => {}}>
		<svelte:boundary>
			<p
				{@attach () => {
					effect = 'ran';
				}}
			>
				{await promise}
			</p>

			{#snippet pending()}
				<p out:out_fails>loading</p>
			{/snippet}
		</svelte:boundary>
	</svelte:boundary>
</output>
