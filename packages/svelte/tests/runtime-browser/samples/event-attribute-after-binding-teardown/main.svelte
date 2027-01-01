<script lang="ts">
	let player = $state<HTMLAudioElement>();
	let muted = $state(false);
	let calls = $state<boolean[]>([]);
</script>

{#if !muted}
	<audio bind:this={player} bind:muted onvolumechange={() => calls.push(!!player?.muted && muted)}></audio>
{/if}

<output>{calls.join(',')}</output>
