<script lang="ts">
	import { flushSync } from 'svelte';

	let ready = $state(false);
	let show = $state(false);
	const pending = Promise.withResolvers<string>();

	function run() {
		flushSync(() => (ready = true));
		show = true;
	}

	function fail(error: unknown) {
		// The read and the unrelated throw happen in the same synchronous reaction.
		console.log(String(error) + ' ' + ready);
		throw error;
	}
</script>

<button onclick={run}>Run</button>
<p>{await (ready ? pending.promise : 'idle')}</p>

{#each ['x', 42, undefined] as error}
	<svelte:boundary onerror={(e) => console.log(e)}>
		{#if show}
			{fail(error)}
		{/if}

		{#snippet failed(e)}
			<output>{String(e)}</output>
		{/snippet}
	</svelte:boundary>
{/each}
