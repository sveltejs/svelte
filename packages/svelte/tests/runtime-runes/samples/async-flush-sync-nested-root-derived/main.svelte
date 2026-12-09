<script lang="ts">
	import { flushSync } from 'svelte';

	let output: HTMLOutputElement;
	let count = $state(0);
	let derived_count = $derived.by(() => {
		if (count > 0) {
			$effect.root(() => {
				flushSync();
			})();
		}

		return count;
	});

	function update() {
		count += 1;
		const value = derived_count;
		console.log(`after reading $derived: ${value} ${output.textContent}`);
	}
</script>

<button onclick={update}>increment</button>
<output bind:this={output}>{count}</output>
