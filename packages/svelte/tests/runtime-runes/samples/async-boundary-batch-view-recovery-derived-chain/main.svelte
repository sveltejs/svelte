<script lang="ts">
	import { flushSync } from 'svelte';

	let text = $state<string>();
	let show = $state(false);
	const pending = Promise.withResolvers<string>();

	const trimmed = $derived(text?.trim());
	const words = $derived(trimmed?.split(' '));
	const first = $derived(words?.[0]);

	const other = $state({ label: 'unrelated' });
	const label = $derived(other.label.toUpperCase());

	function run() {
		// Warm a disconnected derived. It stays MAYBE_DIRTY even without an override.
		void label;
		flushSync(() => (text = 'hello world'));
		show = true;
	}

	function fail() {
		console.log(label);
		throw new Error('unrelated');
	}
</script>

<button onclick={run}>Run</button>
<button onclick={() => pending.resolve('ready')}>Finish</button>
<button onclick={() => (text = 'updated')}>Update</button>

<!-- Cache the chain before the pending batch changes its source. -->
<span>{first}</span>
<p>{await (text ? pending.promise : 'idle')}</p>

<svelte:boundary onerror={() => console.log('onerror')}>
	{#if show}
		<output>{first!.toUpperCase()}</output>
	{/if}

	{#snippet failed()}
		<output>failed</output>
	{/snippet}
</svelte:boundary>

<svelte:boundary onerror={(error) => console.log(error.message)}>
	{#if show}
		{fail()}
	{/if}
</svelte:boundary>
