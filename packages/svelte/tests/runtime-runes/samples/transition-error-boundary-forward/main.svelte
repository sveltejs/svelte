<script lang="ts">
	let show_onerror = $state(true);
	let show_failed = $state(true);
	let errors: string[] = $state([]);

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}

	function push(error: unknown) {
		errors.push((error as Error).message);
	}

	function rethrow(error: unknown): never {
		throw new Error(`rethrown: ${(error as Error).message}`);
	}
</script>

<button onclick={() => (show_onerror = false)}>hide onerror</button>
<button onclick={() => (show_failed = false)}>hide failed</button>

<output>
	{#if show_onerror}
		<div>
			<svelte:boundary onerror={push}>
				<svelte:boundary onerror={rethrow}>
					<p out:out_fails|global>shown</p>
				</svelte:boundary>
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_failed}
		<div>
			<svelte:boundary onerror={push}>
				<svelte:boundary>
					<p out:out_fails|global>shown</p>

					{#snippet failed(error)}
						<p>{rethrow(error)}</p>
					{/snippet}
				</svelte:boundary>
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>{errors.join(', ')}</output>
