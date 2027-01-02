<script lang="ts">
	let { initial_volume, initial_muted } = $props();
	let ready = false;
	let volume = $state(await initial_volume);
	let muted = $state(await initial_muted);
	ready = true;
</script>

<audio bind:volume bind:muted onvolumechange={() => console.log(volume, ready ? muted : 'pending')}></audio>
