<script lang="ts">
	import { Tween } from 'svelte/motion';

	let x = $state(0);
	const y = new Tween(0, { duration: 200 });

	async function scroll() {
		y.target = 500;

		for (let i = 0; i < 5; i += 1) {
			x += 10;
			await new Promise(requestAnimationFrame);
		}
	}
</script>

<svelte:window
	bind:scrollX={x}
	bind:scrollY={() => y.current, (value) => y.set(value, { duration: 0 })}
/>

<div style="position: fixed">
	<output>{x} {y.current}</output>
	<button onclick={scroll}>scroll</button>
</div>

<div style="width: 9000px; height: 9000px"></div>
