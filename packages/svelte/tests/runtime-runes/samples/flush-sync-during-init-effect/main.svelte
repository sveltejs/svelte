<script lang="ts">
	import { flushSync } from 'svelte';

	let count = $state(0);

	$effect.pre(() => {
		$effect(() => {
			console.log(count);
		});

		flushSync();
	});
</script>

<button onclick={() => count++}>increment</button>
<output>{count}</output>
