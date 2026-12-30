<script lang="ts">
	import { flushSync, tick } from 'svelte';

	let data = $state<{ value: number }>();
	let show = $state(false);
	const deferred = Promise.withResolvers<string>();

	async function run() {
		flushSync(() => (data = { value: 1 }));
		show = true;
		await tick();
		deferred.resolve('ready');
	}
</script>

<button onclick={run}>Run</button>
<button onclick={() => (data = { value: 2 })}>Update</button>
<p>{await (data ? deferred.promise : 'idle')}</p>

<svelte:boundary>
	{#if show}
		<output>{data!.value}</output>
	{/if}

	{#snippet failed(error, reset)}
		<output>{error.message}</output>
		<button onclick={reset}>Retry</button>
	{/snippet}
</svelte:boundary>
