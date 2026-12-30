<script>
	let volume = $state(await Promise.resolve(1));
	let muted = $state(await new Promise((r) => setTimeout(() => r(false), 50)));
</script>

<audio
	bind:volume
	bind:muted
	onvolumechange={(e) => console.log(volume, e.currentTarget.volume)}
></audio>
