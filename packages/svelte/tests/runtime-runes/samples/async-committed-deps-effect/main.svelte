<script lang="ts">
	import { getAbortSignal, untrack } from 'svelte';

	let trigger = $state(0);
	let index = $state(0);
	const gates = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
	let values = $state([10, 20, 30]);
	const selected = $derived.by(() => {
		getAbortSignal();
		return values[index];
	});

	function wait() {
		if (trigger === 1) {
			// The run committed just before the user effect is itself a deferred read.
			values = [...values];
			void selected;
		}
		trigger++;
	}

	function advance() {
		index = trigger;
		untrack(() => console.log(selected));
	}

	$effect.pre(() => {
		if (trigger === 1) advance();
	});

	$effect(() => {
		if (trigger === 2) advance();
	});
</script>

<button onclick={wait}>wait</button>
<button onclick={() => values[trigger - 1]++}>update displayed</button>
<button onclick={() => gates[trigger - 1].resolve()}>resolve</button>
{#if index}{await gates[index - 1].promise}{/if}
<output>{selected}</output>
