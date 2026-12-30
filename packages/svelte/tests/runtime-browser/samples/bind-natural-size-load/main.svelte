<script lang="ts">
	import { flushSync } from 'svelte';

	let photo = $state({ loaded: false, height: 0 });
	let width = $state(0);
	let canvas: HTMLCanvasElement;

	function draw(value: number) {
		if (!photo.loaded) return;
		flushSync(() => (width = value));
		canvas.getContext('2d')!.fillRect(0, 0, value, 20);
	}
</script>

<img
	alt=""
	src={'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>'}
	onload={() => (photo = { loaded: true, height: 0 })}
	bind:naturalWidth={null, draw}
	bind:naturalHeight={photo.height}
/>
<canvas bind:this={canvas} {width} height="20"></canvas>
<output>{photo.loaded} {photo.height}</output>
