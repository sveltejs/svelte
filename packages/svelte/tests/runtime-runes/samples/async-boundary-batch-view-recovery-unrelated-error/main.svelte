<script lang="ts">
	import { flushSync } from 'svelte';
	import Probe from './Probe.svelte';

	let unrelated = $state(false);
	let broken = $state(false);
	const earlier = Promise.withResolvers<string>();
	const blocker = Promise.withResolvers<string>();

	function run() {
		flushSync(() => (unrelated = true));
		broken = true;
	}

	let first = true;
	function fail(kind: string) {
		// A retry would swallow the original error.
		if (kind === 'once') {
			if (!first) return 'recovered';
			first = false;
		}

		console.log('throw ' + kind);
		throw new Error(kind);
	}
</script>

<button onclick={run}>Run</button>
<button onclick={() => blocker.resolve('done')}>Commit</button>
<button onclick={() => earlier.resolve('ready')}>Finish</button>
<p>{await (unrelated ? earlier.promise : 'idle')}</p>
<p>{await (broken ? blocker.promise : 'idle')}</p>

{#each ['once', 'persistent'] as kind}
	<svelte:boundary onerror={(error) => console.log(error.message)}>
		<Probe />
		{#if broken}
			{fail(kind)}
		{/if}

		{#snippet failed(error)}
			<output>{error.message}</output>
		{/snippet}
	</svelte:boundary>
{/each}
