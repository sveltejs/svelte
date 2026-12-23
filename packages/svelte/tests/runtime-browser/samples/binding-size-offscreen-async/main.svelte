<script>
	import { flushSync } from 'svelte';
	import { log } from './log.js';

	let show = $state(false);
	let count = $state(0);
	let resolve;
	const loading = new Promise((r) => (resolve = r));

	function load() {
		flushSync(() => (show = true));
		// an unrelated update, while the block is still offscreen
		flushSync(() => count++);
		log.push('resolving');
		resolve('loaded');
	}
</script>

<button onclick={load}>{count}</button>

{#if show}
	<div style="width: 120px" bind:clientWidth={null, (width) => log.push(width)}></div>
	{await loading}
{/if}
