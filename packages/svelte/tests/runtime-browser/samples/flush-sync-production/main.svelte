<script lang="ts">
	import { flushSync } from 'svelte';

	flushSync();

	let count = $state(0);
	let value = $derived.by(() => {
		flushSync();
		return count;
	});

	$effect(() => {
		flushSync();
	});
</script>

<button onclick={() => flushSync(() => count++)}>increment</button>
<output>{value}</output>
