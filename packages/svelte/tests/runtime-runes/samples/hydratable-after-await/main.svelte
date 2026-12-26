<script lang="ts">
	import { hydratable } from 'svelte';

	let { environment } = $props();
	let count = $state(0);

	const key = await Promise.resolve('a');
	const a = await hydratable(key, async () => environment);
</script>

<button onclick={() => count++}>update</button>
<output>{a} {await hydratable(await Promise.resolve(key + count), () => environment)}</output>
