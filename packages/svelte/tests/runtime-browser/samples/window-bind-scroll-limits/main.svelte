<script lang="ts">
	import { tick } from 'svelte';
	import Child from './Child.svelte';

	let y = $state(0);
	let height = $state(600);
	let show = $state(false);
	let progress = $state(false);

	function onscroll() {
		if (!progress) {
			progress = true;
			requestAnimationFrame(() => (y += 10));
		}
	}

	$effect(() => {
		if (show) y = 500;
	});

	async function mount() {
		// The window is already at the top, so this won't fire a scroll event.
		y = -200;
		await tick();
		show = true;
	}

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

<svelte:window {onscroll} bind:scrollY={y} />

<div style="position: fixed">
	<output>{y}</output>
	<button onclick={() => scrollTo(0, 300)}>scroll</button>
	<button onclick={mount}>mount</button>
	<button onclick={snap}>snap</button>
	<button onclick={follow}>follow</button>
</div>

{#if progress}
	<Child />
{/if}

{#if show}
	<Child />
{/if}

{#each { length: 6 }}
	<div style="height: {height}px; scroll-snap-align: start; scroll-snap-stop: always"></div>
{/each}
