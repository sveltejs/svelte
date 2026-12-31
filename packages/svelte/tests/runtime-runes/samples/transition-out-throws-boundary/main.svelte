<script lang="ts">
	let boom = $state(false);
	let trigger_reset = $state(false);
	let reset_failed: (() => void) | null = null;
	let resolve_pending: (value: string) => void;
	const pending_promise = new Promise<string>((r) => {
		resolve_pending = r;
	});

	function broken(_node: Element) {
		throw new Error('out failed');
	}

	function fail() {
		if (boom) throw new Error('boom');
		return 'ok';
	}

	$effect.pre(() => {
		if (trigger_reset && reset_failed) {
			trigger_reset = false;
			boom = false;
			reset_failed();
		}
	});
</script>

<button onclick={() => (boom = true)}>fail</button>
<button onclick={() => (trigger_reset = true)}>reset</button>
<button onclick={() => resolve_pending('done')}>resolve</button>

<svelte:boundary>
	<p>{fail()}</p>

	{#snippet failed(_error: unknown, reset: () => void)}
		{(reset_failed = reset)}
		<p out:broken>failed</p>
	{/snippet}
</svelte:boundary>

<svelte:boundary>
	<p>{await pending_promise}</p>

	{#snippet pending()}
		<p out:broken>pending</p>
	{/snippet}
</svelte:boundary>
