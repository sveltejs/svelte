<script>
	import { flushSync } from 'svelte';

	let muted = $state(false);
	let calls = $state(0);
</script>

{#if !muted}
	<!-- `flushSync` removes the element while the binding is still being updated -->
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
