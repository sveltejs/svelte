<script lang="ts">
	import { fade } from 'svelte/transition';

	function noop() {}

	const saved = $state({
		currentTime: 0,
		buffered: [] as { start: number; end: number }[],
		seekable: [] as { start: number; end: number }[],
		played: [] as { start: number; end: number }[],
		seeking: false,
		ended: false,
		readyState: 0,
		playbackRate: 1,
		paused: true,
		volume: 1,
		muted: false,
		duration: 0,
		videoWidth: 0,
		videoHeight: 0
	});
	let item = $state<typeof saved | null>(saved);
	let deferred_duration = $state(0);
</script>

<button onclick={() => (item = item ? null : saved)}>toggle</button>

{#if item}
	<video
		bind:currentTime={item.currentTime}
		bind:buffered={item.buffered}
		bind:seekable={item.seekable}
		bind:played={item.played}
		bind:seeking={item.seeking}
		bind:ended={item.ended}
		bind:readyState={item.readyState}
		bind:playbackRate={item.playbackRate}
		bind:paused={item.paused}
		bind:volume={item.volume}
		bind:muted={item.muted}
		bind:duration={item.duration}
		bind:videoWidth={item.videoWidth}
		bind:videoHeight={item.videoHeight}
		transition:fade={{ duration: 100 }}
	></video>
	<!-- Actions defer bindings to queued effects, even when the action does nothing. -->
	<video use:noop bind:duration={deferred_duration}></video>
{/if}

<output>{JSON.stringify(item)}</output>
<output>{deferred_duration}</output>
