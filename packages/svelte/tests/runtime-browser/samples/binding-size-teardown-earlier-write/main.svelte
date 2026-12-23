<script>
	import { log } from './log.js';

	let width = $state(0);
	let loading = $state(true);

	$effect(() => {
		if (width > 0) loading = false;
	});
</script>

<div style="width: 250px" bind:clientWidth={width}></div>

{#if loading}
	<div {@attach () => () => log.push(width)}>loading</div>
{/if}
