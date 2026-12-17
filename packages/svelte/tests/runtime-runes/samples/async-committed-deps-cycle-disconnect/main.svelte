<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let flag = $state(false);
	let reset = $state(false);
	const a: number = $derived.by(() => {
		// Runs with a signal aren't copied into the next batch when replaced.
		getAbortSignal();
		return flag ? b : 1;
	});
	const b: number = $derived(flag ? 2 : a);

	function toggle(should_reset: boolean) {
		flag = !flag;
		console.log(a);
		reset = should_reset;
	}

	$effect.pre(() => {
		if (reset) {
			flag = false;
			console.log(a);
		}
	});
</script>

<button onclick={() => toggle(false)}>toggle</button>
<button onclick={() => toggle(true)}>reset</button>
{#if !flag}<output>{a} {b}</output>{/if}
