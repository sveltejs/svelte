<script lang="ts">
	import { untrack } from 'svelte';

	let runs = $state(0);
	const array = $state([2, 1]);

	const direction = $derived.by(() => {
		untrack(() => (runs += 1));
		return 1;
	});

	$inspect(runs).with((type, value) => console.log(type, value));
</script>

<button onclick={() => array.sort((a, b) => (a - b) * direction)}>sort</button>
