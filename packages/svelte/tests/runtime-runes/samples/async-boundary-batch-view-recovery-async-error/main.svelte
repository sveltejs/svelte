<script lang="ts">
	import { flushSync } from 'svelte';

	let ready = $state(false);
	let show = $state(false);
	const pending = Promise.withResolvers<string>();

	function run() {
		flushSync(() => (ready = true));
		show = true;
	}

	async function load() {
		console.log('load ' + ready);
		await Promise.resolve();
		throw new Error('async');
	}
</script>

<button onclick={run}>Run</button>
<p>{await (ready ? pending.promise : 'idle')}</p>

<svelte:boundary onerror={(error) => console.log(error.message)}>
	{#if show}
		{await load()}
	{/if}

	{#snippet failed(error)}
		<output>{error.message}</output>
	{/snippet}
</svelte:boundary>
