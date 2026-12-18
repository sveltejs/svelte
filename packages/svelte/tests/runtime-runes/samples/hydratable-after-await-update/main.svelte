<script lang="ts">
	import { hydratable } from 'svelte';

	let { environment, gate } = $props();
	let count = $state(0);

	function read(key: string) {
		const changed = hydratable(key + count, () => environment);
		const stable = hydratable('stable', () => environment);
		return `${changed} ${stable}`;
	}

	const key = await gate;
	const values = read(key);
</script>

<button onclick={() => count++}>update</button>
<output>{values}</output>
