<script lang="ts">
	import { tick } from 'svelte';
	import Child from './Child.svelte';

	let y = $state(0);
	let height = $state(600);
	let show = $state(false);

	$effect(() => {
		if (show) y = 500;
	});

	function snap() {
		document.body.style.margin = '0';
		document.documentElement.style.scrollSnapType = 'y mandatory';
		y = 1800;
	}

	async function follow() {
		for (let i = 0; i < 3; i += 1) {
			height += 100;
			await tick();
			y = document.documentElement.scrollHeight;
			await new Promise((fulfil) => setTimeout(fulfil, 30));
		}
	}
</script>

<svelte:window bind:scrollY={y} />

<div style="position: fixed">
	<output>{y}</output>
	<button onclick={() => (show = true)}>mount</button>
	<button onclick={snap}>snap</button>
	<button onclick={follow}>follow</button>
</div>

{#if show}
	<Child />
{/if}

{#each { length: 6 }}
	<div style="height: {height}px; scroll-snap-align: start; scroll-snap-stop: always"></div>
{/each}
