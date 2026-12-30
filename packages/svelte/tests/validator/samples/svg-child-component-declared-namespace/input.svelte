<svelte:options namespace="svg"/>

<script>
	let { x, y, width, height } = $props();
</script>

<rect x={x} y={y} width={width} height={height}/>
