<script>
	import { fork } from 'svelte';
	import { log } from './log.js';

	let show = $state(false);
	let count = $state(0);
	let forked;
</script>

<button onclick={() => (forked = fork(() => (show = true)))}>fork</button>
<button onclick={() => count++}>{count}</button>
<button onclick={() => forked.commit()}>commit</button>

{#if show}
	<div style="width: 120px" bind:clientWidth={null, (width) => log.push(width)}></div>
{/if}
