<script lang="ts">
	import { createBubbler } from 'svelte/legacy';

	const bubble = createBubbler();
	const onclick = bubble('click');
</script>

<button {onclick}>click me</button>
