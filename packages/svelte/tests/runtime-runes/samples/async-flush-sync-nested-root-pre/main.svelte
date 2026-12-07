<script lang="ts">
	import { flushSync } from 'svelte';

	let output: HTMLOutputElement;
	let count = $state(0);
	let doubled = $state(0);

	$effect.pre(() => {
		if (count > 0) {
			$effect.root(() => {
				flushSync(() => {
					doubled = count * 2;
				});
			})();

			console.log(`in $effect.pre: ${output.textContent}`);
		}
	});
</script>

<button onclick={() => (count += 1)}>increment</button>
<output bind:this={output}>{count}/{doubled}</output>
