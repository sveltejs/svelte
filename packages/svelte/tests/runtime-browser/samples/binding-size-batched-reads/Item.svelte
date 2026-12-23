<script>
	import { log } from './log.js';

	let element = $state();
	let width = $state(0);

	$effect(() => {
		element.style.maxWidth = `${width}px`;
		log.push('write');
	});
</script>

<div bind:this={element} bind:clientWidth={width}></div>
