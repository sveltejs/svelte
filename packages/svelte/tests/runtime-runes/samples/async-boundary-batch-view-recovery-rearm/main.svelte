<script lang="ts">
	import { flushSync } from 'svelte';

	let data1 = $state<{ value: number }>();
	let show1 = $state(false);
	const deferred1 = Promise.withResolvers<string>();

	let data2 = $state<{ value: number }>();
	let show2 = $state(false);
	const deferred2 = Promise.withResolvers<string>();

	function run_first() {
		flushSync(() => (data1 = { value: 1 }));
		show1 = true;
	}

	function run_second() {
		flushSync(() => (data2 = { value: 2 }));
		show2 = true;
	}
</script>

<button onclick={run_first}>First</button>
<button onclick={run_second}>Second</button>
<p>{await (data1 ? deferred1.promise : 'idle')}</p>
<p>{await (data2 ? deferred2.promise : 'idle')}</p>

<svelte:boundary onerror={() => console.log('onerror')}>
	{#if show1}
		<output>{data1!.value}</output>
	{/if}
	{#if show2}
		<output data-second>{data2!.value}</output>
	{/if}

	{#snippet failed(error)}
		<output data-failed>{error.message}</output>
	{/snippet}
</svelte:boundary>
