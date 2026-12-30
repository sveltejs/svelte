<script>
	let player = $state();
	let muted = $state(false);
	let saved = $state(false);
</script>

{#if !muted}
	<audio bind:this={player} bind:muted onvolumechange={() => (saved = player.muted)}></audio>
	<button onclick={() => (player.muted = true)}>mute</button>
{/if}

<p>{muted} {saved}</p>
