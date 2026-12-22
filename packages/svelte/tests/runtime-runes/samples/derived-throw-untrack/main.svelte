<script lang="ts">
	import { untrack } from 'svelte';

	let count = $state(0);
	let value = $state(-1);

	const throwing = $derived.by(() => {
		throw new Error(String(count));
	});

	$effect(() => {
		try {
			untrack(() => throwing);
		} catch {
			// The derived already read count, but the effect must track it independently.
			value = count;
		}
	});
</script>

<button onclick={() => count++}>increment</button>
<output>{value}</output>
