<script lang="ts">
	import { tick } from 'svelte';

	let y = $state(0);
	let height = $state(600);
	let step = 1;

	const wait = (ms: number) => new Promise((fulfil) => setTimeout(fulfil, ms));

	function snap() {
		document.body.style.margin = '0';
		document.documentElement.style.scrollSnapType = 'y mandatory';
		y = 1800;
	}

	async function smooth() {
		document.documentElement.style.scrollBehavior = 'smooth';

		for (let i = 1; i <= 5; i += 1) {
			y = i * 100;
			await wait(50);
		}
	}

	function glide() {
		step = 100;
		document.documentElement.style.scrollBehavior = 'smooth';
		y = 2000;
	}

	async function reverse() {
		glide();
		await wait(250);
		y = scrollY - 20;
		await wait(60);
		y = 200;
	}

	async function jump() {
		document.documentElement.style.scrollBehavior = 'smooth';
		y = 1500;
		await wait(20);
		y = 1600;
		await wait(20);
		scrollTo({ top: 1000, behavior: 'instant' });
	}

	async function follow() {
		for (let i = 0; i < 3; i += 1) {
			height += 100;
			await tick();
			y = document.documentElement.scrollHeight;
			await wait(30);
		}
	}
</script>

<svelte:window bind:scrollY={() => y, (value) => (y = Math.round(value / step) * step)} />

<div style="position: fixed">
	<output>{y}</output>
	<button onclick={snap}>snap</button>
	<button onclick={smooth}>smooth</button>
	<button onclick={glide}>glide</button>
	<button onclick={reverse}>reverse</button>
	<button onclick={jump}>jump</button>
	<button onclick={follow}>follow</button>
</div>

{#each { length: 6 }}
	<div style="height: {height}px; scroll-snap-align: start; scroll-snap-stop: always"></div>
{/each}
