<script lang="ts">
	import { on } from 'svelte/events';

	let stop = () => {};
	let tag = 'button';

	function start(event: PointerEvent) {
		stop = on(event.target!, 'pointermove', () => console.log('move'));
	}
</script>

<div onpointerdown={start} onpointerup={() => stop()}></div>
<svelte:element this={tag} {...{ onpointerdown: start, onpointerup: () => stop() }} />
