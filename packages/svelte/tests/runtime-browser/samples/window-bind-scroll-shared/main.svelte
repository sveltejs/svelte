<script lang="ts">
	import { Tween } from 'svelte/motion';
	import Child from './Child.svelte';

	const y = new Tween(0, { duration: 200 });

	async function jump_then_animate() {
		await y.set(100, { duration: 0 });
		y.target = 500;
	}

	function write_during_scroll() {
		addEventListener('scroll', () => y.set(1100, { duration: 0 }), { once: true });
		scrollTo(0, 1000);
	}
</script>

<svelte:window bind:scrollY={() => y.current, (value) => y.set(value, { duration: 0 })} />
<Child {y} />

<div style="position: fixed">
	<output>{y.current}</output>
	<button onclick={jump_then_animate}>jump, then animate</button>
	<button onclick={write_during_scroll}>write during scroll</button>
</div>

<div style="height: 9000px"></div>
