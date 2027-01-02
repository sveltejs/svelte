<script lang="ts">
	import { Spring } from 'svelte/motion';

	const x = new Spring(0);
</script>

<div
	style="width: 200px; overflow: auto"
	bind:scrollLeft={() => x.current, (v) => x.set(v, { instant: true })}
>
	<section style="width: 2000px; height: 100px"></section>
</div>

<button onclick={() => (x.target = 500)}>scroll</button>
<output>{x.current}</output>
