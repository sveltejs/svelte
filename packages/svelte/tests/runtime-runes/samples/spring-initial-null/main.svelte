<script lang="ts">
	import { Spring } from 'svelte/motion';

	const spring = new Spring<number | null>(null);
</script>

<button onclick={() => spring.set(100)}>set</button>
<output>{String(spring.current)}</output>
