<script lang="ts">
	let paused = $state(true);
</script>

<audio bind:paused></audio>
<output>{paused ? 'Play' : 'Pause'}</output>
