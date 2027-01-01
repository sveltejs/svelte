<script lang="ts">
	const camera = new MediaStream();
	const screen = new MediaStream();
	let swap = $state(false);
</script>

<button onclick={() => (swap = !swap)}>swap</button>

<video srcObject={camera} {...(swap ? {} : { srcobject: screen })}></video>
<video srcObject={swap ? null : camera} {...(swap ? { srcobject: screen } : {})}></video>
