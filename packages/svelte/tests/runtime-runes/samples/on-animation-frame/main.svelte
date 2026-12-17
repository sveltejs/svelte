<script lang="ts">
	import { onAnimationFrame } from 'svelte';

	let stop: () => void;

	function start() {
		stop = $effect.root(() => {
			$effect(() => {
				onAnimationFrame((time) => console.log(time));
			});
		});
	}
</script>

<button onclick={start}>start</button>
<button onclick={() => stop()}>stop</button>
