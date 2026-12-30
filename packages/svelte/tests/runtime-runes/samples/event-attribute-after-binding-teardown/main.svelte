<script>
	import { flushSync } from 'svelte';

	let muted = $state(false);
	let calls = $state(0);
</script>

{#if !muted}
	<!-- `flushSync` stands in for the microtasks that the browser flushes between two listeners -->
	<audio
		bind:muted={
			() => muted,
			(value) => {
				muted = value;
				flushSync();
			}
		}
		onvolumechange={() => calls++}
	></audio>
{/if}

<p>{muted} {calls}</p>
