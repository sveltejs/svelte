<script>
	const camera = new MediaStream();
	const screen = new MediaStream();
	let overrides = $state.raw({ srcobject: screen });
	let video;
</script>

<button onclick={() => (overrides = {})}>remove</button>
<button onclick={() => (overrides = { srcobject: screen })}>override</button>

<video srcObject={camera} {...overrides} bind:this={video}></video>
