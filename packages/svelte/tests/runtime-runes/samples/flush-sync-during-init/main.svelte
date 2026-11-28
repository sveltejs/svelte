<script lang="ts">
	import { flushSync } from 'svelte';

	let count = $state(0);
	let double = $state(0);

	$effect.pre(() => {
		double = count * 2;
	});

	count = 1;
	flushSync();
</script>

<button onclick={() => count++}>increment</button>
<output>{count} {double}</output>
