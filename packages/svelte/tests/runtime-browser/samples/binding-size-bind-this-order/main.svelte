<script lang="ts">
	let canvas: HTMLCanvasElement | undefined = $state();

	function resize(width: number) {
		canvas!.width = width;
	}
</script>

<!-- `bind:this` must have been applied by the time the size is first reported -->
<canvas style="width: 200px" bind:this={canvas} bind:clientWidth={null, resize}></canvas>
