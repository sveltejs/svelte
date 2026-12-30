<script lang="ts">
	import { flushSync } from 'svelte';

	let data = $state<{ value: number }>();
	let show = $state(false);
	let id = $state(1);

	const outer = Promise.withResolvers<string>();
	const hold = Promise.withResolvers<string>();
	const a1 = Promise.withResolvers<string>();
	const a2 = Promise.withResolvers<string>();
	const b1 = Promise.withResolvers<string>();
	const b2 = Promise.withResolvers<string>();

	function fetch_a(current: number) {
		return current === 1 ? a1.promise : a2.promise;
	}

	function fetch_b(current: number) {
		return current === 1 ? b1.promise : b2.promise;
	}

	function run() {
		flushSync(() => (data = { value: 1 }));
		show = true;
	}

	function overlap() {
		id = 2;
	}

	function resolve_a2() {
		a2.resolve('a2');
	}

	function resolve_retry() {
		a1.resolve('a1');
		b1.resolve('b1');
	}

	function finish_overlap() {
		outer.resolve('ready');
		b2.resolve('b2');
		hold.resolve('done');
	}
</script>

<button onclick={run}>Run</button>
<button onclick={overlap}>Overlap</button>
<button onclick={resolve_a2}>Resolve a2</button>
<button onclick={resolve_retry}>Resolve retry</button>
<button onclick={finish_overlap}>Finish overlap</button>

<p>{await (data ? outer.promise : 'idle')}</p>
<p>{await (id === 2 ? hold.promise : 'idle')}</p>

<svelte:boundary onerror={() => console.log('onerror')}>
	{#if show}
		<output data-data>{data!.value}</output>
		<output data-id>{id}</output>
		<output data-a>{#if true}{await fetch_a(id)}{/if}</output>
		<output data-b>{#if true}{await fetch_b(id)}{/if}</output>
	{/if}

	{#snippet failed(error)}
		<output data-failed>{error.message}</output>
	{/snippet}
</svelte:boundary>
