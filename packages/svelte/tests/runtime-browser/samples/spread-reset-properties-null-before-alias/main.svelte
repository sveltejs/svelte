<script>
	const camera = new MediaStream();
	const screen = new MediaStream();
	let share = $state(false);
</script>

<button onclick={() => (share = !share)}>switch</button>
<video srcObject={share ? null : camera} {...(share ? { srcobject: screen } : {})}></video>
