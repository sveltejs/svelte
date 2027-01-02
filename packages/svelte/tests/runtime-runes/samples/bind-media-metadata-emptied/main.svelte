<script lang="ts">
	let duration = $state<number>();
	let width = $state<number>();
	let height = $state<number>();
</script>

<video bind:duration bind:videoWidth={width} bind:videoHeight={height}></video>
<output>{duration} {width} {height}</output>
