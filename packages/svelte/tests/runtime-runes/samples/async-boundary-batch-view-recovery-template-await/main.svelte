<script lang="ts">
	import { flushSync } from 'svelte';

	let data = $state<{ value: number }>();
	let show = $state(false);
	const deferred = Promise.withResolvers<string>();
	const inner_deferred = Promise.withResolvers<string>();

	function run() {
		flushSync(() => (data = { value: 1 }));
		show = true;
	}

	function resolve_inner() {
		inner_deferred.resolve('ok');
	}
</script>

<button onclick={run}>Run</button>
<button onclick={resolve_inner}>Resolve inner</button>
<p>{await (data ? deferred.promise : 'idle')}</p>

<svelte:boundary onerror={() => console.log('onerror')}>
	{#if show}
		<output>{data!.value}</output>
		{#if await inner_deferred.promise}
			<span data-inner>{data!.value}</span>
		{/if}
	{/if}

	{#snippet failed(error)}
		<output data-failed>{error.message}</output>
	{/snippet}
</svelte:boundary>
