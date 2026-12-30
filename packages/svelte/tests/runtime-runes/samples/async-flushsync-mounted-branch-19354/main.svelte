<script lang="ts">
	import { flushSync, tick } from 'svelte';

	let data = $state<{ value: number }>();
	let show = $state(false);
	const deferred = Promise.withResolvers<string>();

	let retry_data = $state<{ value: number }>();
	let retry_show = $state(false);
	const retry_outer = Promise.withResolvers<string>();

	function load() {
		return new Promise<string>((_, reject) => {
			setTimeout(() => reject(new Error('boom')), 5);
		});
	}

	async function run() {
		flushSync(() => (data = { value: 1 }));
		show = true;
		await tick();
		deferred.resolve('ready');
	}

	function run_retry() {
		flushSync(() => (retry_data = { value: 1 }));
		retry_show = true;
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

<button onclick={run_retry}>Run retry</button>
<p>{await (retry_data ? retry_outer.promise : 'idle')}</p>

<svelte:boundary onerror={() => console.log('onerror')}>
	{#if retry_show}
		<output>{retry_data!.value}</output>
		<span>{await load()}</span>
	{/if}

	{#snippet failed(error)}
		<output data-failed>{error.message}</output>
	{/snippet}
</svelte:boundary>
