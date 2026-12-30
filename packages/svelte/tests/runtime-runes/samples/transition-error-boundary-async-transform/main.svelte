<script lang="ts">
	let show_inner = $state(true);
	let show_outer = $state(true);
	let show_throws = $state(true);
	let show_rejects = $state(true);
	let show_both = $state(true);
	let errors: string[] = $state([]);

	function out_fails(node: Element): never {
		throw new Error('out failed');
	}

	function out_throws(node: Element): never {
		throw new Error('throw');
	}

	function out_rejects(node: Element): never {
		throw new Error('reject');
	}

	function push(error: unknown) {
		errors.push((error as Error).message);
	}
</script>

<button onclick={() => (show_inner = false)}>hide inner</button>
<button onclick={() => (show_outer = false)}>hide outer</button>
<button onclick={() => (show_throws = false)}>hide throws</button>
<button onclick={() => (show_rejects = false)}>hide rejects</button>
<button onclick={() => (show_both = false)}>hide both</button>

<output>
	{#if show_inner}
		<div>
			<svelte:boundary onerror={push}>
				<p out:out_fails|global>shown</p>
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	<svelte:boundary>
		{#if show_outer}<p out:out_fails>shown</p>{/if}

		{#snippet failed(error)}
			<p>{(error as Error).message}</p>
		{/snippet}
	</svelte:boundary>
</output>

<output>
	{#if show_throws}
		<div>
			<svelte:boundary onerror={push}>
				<svelte:boundary onerror={push}>
					<p out:out_throws|global>shown</p>
				</svelte:boundary>
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_rejects}
		<div>
			<svelte:boundary onerror={push}>
				<svelte:boundary onerror={push}>
					<p out:out_rejects|global>shown</p>
				</svelte:boundary>
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>
	{#if show_both}
		<div>
			<svelte:boundary onerror={push}>
				<svelte:boundary onerror={push}><p out:out_rejects|global>one</p></svelte:boundary>
				<svelte:boundary onerror={push}><p out:out_rejects|global>two</p></svelte:boundary>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>{errors.join(', ')}</output>
